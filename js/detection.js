/* ========================================
   Respira — Detection Module

   Primary signal: mouth openness (lip distance)
   - Mouth open = exhaling (blowing)
   - Mouth closed = inhaling (through nose)

   CalmScore is based on:
   - Slow, rhythmic breathing pattern (open→close cycles)
   - Facial relaxation (eyebrow distance)
   ======================================== */

const Detection = (() => {
  // Mouth openness history
  const mouthHistory = [];
  const HISTORY_SIZE = 180; // ~6 seconds at 30fps

  // Baselines from calibration
  let baselineMouthClosed = null;  // lip distance when mouth closed
  let baselineMouthRange = null;   // typical range of mouth movement
  let baselineEyebrowDist = null;
  let calibrationSamples = [];

  // Breathing rhythm analysis
  let lastBreathState = 'unknown'; // 'inhale' | 'exhale'
  let breathCycleTimes = [];       // duration of last N full cycles
  let lastCycleStart = 0;

  // Smoothing
  let smoothedCalmScore = 0.3;
  const SMOOTH_FACTOR = 0.12;

  // Current raw values (exposed for debug)
  let currentMouthOpenness = 0;
  let currentIsExhaling = false;

  // Demo mode
  let demoStartTime = null;

  function reset() {
    mouthHistory.length = 0;
    baselineMouthClosed = null;
    baselineMouthRange = null;
    baselineEyebrowDist = null;
    calibrationSamples = [];
    smoothedCalmScore = 0.3;
    lastBreathState = 'unknown';
    breathCycleTimes = [];
    lastCycleStart = 0;
    currentMouthOpenness = 0;
    currentIsExhaling = false;
    demoStartTime = null;
  }

  // ---- Process landmarks each frame ----

  function processLandmarks(landmarks) {
    if (!landmarks || landmarks.length === 0) return;

    // Mouth openness: distance between upper lip (13) and lower lip (14)
    const upperLip = landmarks[13];
    const lowerLip = landmarks[14];
    const mouthDist = Math.abs(upperLip.y - lowerLip.y);

    // Also track outer lips for more range: landmarks 0 (top outer) and 17 (bottom outer)
    const outerTop = landmarks[0];
    const outerBottom = landmarks[17];
    const outerMouthDist = Math.abs(outerTop.y - outerBottom.y);

    const now = performance.now();
    mouthHistory.push({ dist: mouthDist, outer: outerMouthDist, t: now });
    if (mouthHistory.length > HISTORY_SIZE) {
      mouthHistory.shift();
    }

    // Calculate normalized mouth openness
    if (baselineMouthClosed !== null && baselineMouthRange !== null && baselineMouthRange > 0) {
      currentMouthOpenness = Math.max(0, Math.min(1,
        (mouthDist - baselineMouthClosed) / baselineMouthRange
      ));
    } else {
      currentMouthOpenness = mouthDist * 30; // rough absolute scale
    }

    // Detect exhale (mouth open) vs inhale (mouth closed)
    const threshold = 0.25;
    const wasExhaling = currentIsExhaling;
    currentIsExhaling = currentMouthOpenness > threshold;

    // Track breathing cycles
    if (!wasExhaling && currentIsExhaling) {
      // Transition to exhale — start of new breath cycle
      if (lastCycleStart > 0) {
        const cycleDuration = now - lastCycleStart;
        if (cycleDuration > 2000 && cycleDuration < 20000) {
          breathCycleTimes.push(cycleDuration);
          if (breathCycleTimes.length > 6) breathCycleTimes.shift();
        }
      }
      lastCycleStart = now;
    }
  }

  // ---- Get calm score from real landmarks ----

  function getCalmScore(landmarks) {
    if (mouthHistory.length < 10) return 0.3;

    // Component 1: Breathing rhythm (slower = calmer)
    let rhythmScore = 0.4; // default mid
    if (breathCycleTimes.length >= 2) {
      const avgCycle = breathCycleTimes.reduce((a, b) => a + b, 0) / breathCycleTimes.length;
      // 4s cycle = fast (score ~0.2), 8s = good (0.6), 12s+ = very calm (0.9)
      rhythmScore = Math.max(0, Math.min(1, (avgCycle - 3000) / 10000));
    }

    // Component 2: Mouth openness consistency (smooth = calmer)
    let consistencyScore = 0.5;
    if (mouthHistory.length > 30) {
      const recent = mouthHistory.slice(-30).map(m => m.dist);
      const diffs = [];
      for (let i = 1; i < recent.length; i++) {
        diffs.push(Math.abs(recent[i] - recent[i - 1]));
      }
      const avgJitter = diffs.reduce((a, b) => a + b, 0) / diffs.length;
      // Less jitter = smoother = calmer
      consistencyScore = Math.max(0, Math.min(1, 1 - avgJitter * 200));
    }

    // Component 3: Facial relaxation (eyebrows)
    let relaxScore = 0.5;
    if (landmarks && baselineEyebrowDist !== null) {
      const leftBrow = landmarks[107];
      const rightBrow = landmarks[336];
      const eyebrowDist = Math.sqrt(
        (leftBrow.x - rightBrow.x) ** 2 +
        (leftBrow.y - rightBrow.y) ** 2
      );
      relaxScore = Math.min(1, Math.max(0, eyebrowDist / baselineEyebrowDist));
    }

    // Composite: breathing rhythm is most important
    const raw = rhythmScore * 0.5 + consistencyScore * 0.25 + relaxScore * 0.25;

    smoothedCalmScore += (raw - smoothedCalmScore) * SMOOTH_FACTOR;
    return smoothedCalmScore;
  }

  // ---- Get direct mouth signal for immediate visual feedback ----
  function getMouthOpenness() {
    return currentMouthOpenness;
  }

  function getIsExhaling() {
    return currentIsExhaling;
  }

  // ---- Calibration ----

  function addCalibrationSample(landmarks) {
    if (!landmarks || landmarks.length === 0) return;

    const upperLip = landmarks[13];
    const lowerLip = landmarks[14];
    const mouthDist = Math.abs(upperLip.y - lowerLip.y);

    calibrationSamples.push(mouthDist);
  }

  function finalizeCalibration(landmarks) {
    if (calibrationSamples.length < 15) return false;

    // Baseline = mouth closed (minimum distances during calibration)
    calibrationSamples.sort((a, b) => a - b);
    // Use the 25th percentile as "closed" baseline
    const closedIdx = Math.floor(calibrationSamples.length * 0.25);
    baselineMouthClosed = calibrationSamples[closedIdx];

    // Range = difference between closed and a typical open
    const maxIdx = Math.floor(calibrationSamples.length * 0.9);
    const typicalMax = calibrationSamples[maxIdx];
    baselineMouthRange = Math.max(0.005, (typicalMax - baselineMouthClosed) * 3);

    // Eyebrow baseline
    if (landmarks) {
      const leftBrow = landmarks[107];
      const rightBrow = landmarks[336];
      baselineEyebrowDist = Math.sqrt(
        (leftBrow.x - rightBrow.x) ** 2 +
        (leftBrow.y - rightBrow.y) ** 2
      );
    }

    return true;
  }

  // ---- Demo mode ----

  function simulateBreathing(time) {
    const cycle = (Math.sin(time * 0.001) + 1) / 2;
    const ramp = Math.min(1, time / 20000);  // 20s ramp — faster early gratification
    const mod = Math.sin(time * 0.0003) * 0.08;
    return Math.max(0, Math.min(1, cycle * 0.45 * ramp + 0.35 + mod * ramp));
  }

  function simulateFacialRelaxation(time) {
    const base = Math.min(0.3 + (time * 0.000008), 0.7);
    const noise = Math.sin(time * 0.0015) * 0.05;
    return Math.max(0.2, Math.min(0.8, base + noise));
  }

  function getDemoCalmScore() {
    if (demoStartTime === null) demoStartTime = Date.now();
    const elapsed = Date.now() - demoStartTime;
    const breathing = simulateBreathing(elapsed);
    const relaxation = simulateFacialRelaxation(elapsed);
    return (breathing * 0.6) + (relaxation * 0.4);
  }

  function getDemoMouthOpenness() {
    if (demoStartTime === null) demoStartTime = Date.now();
    const elapsed = Date.now() - demoStartTime;
    // Simulate mouth opening and closing rhythmically
    const cycle = (Math.sin(elapsed * 0.0008) + 1) / 2;
    return cycle * 0.6;
  }

  function resetDemoTimer() {
    demoStartTime = null;
  }

  return {
    reset,
    processLandmarks,
    getCalmScore,
    getMouthOpenness,
    getIsExhaling,
    addCalibrationSample,
    finalizeCalibration,
    getDemoCalmScore,
    getDemoMouthOpenness,
    resetDemoTimer
  };
})();

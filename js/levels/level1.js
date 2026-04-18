/* ========================================
   Respira — Level 1: El Bosque Tranquilo

   Visual feedback is the game itself:
   - The orb breathes with you (grows on exhale, shrinks on inhale)
   - Scene brightness follows calmScore
   - Trees and mountains glow as you progress
   - No text counters, no guides — the visuals ARE the feedback
   ======================================== */

const Level1 = (() => {
  let canvas, ctx;
  let animFrame = null;
  let isRunning = false;

  // Game state
  let calmScore = 0.5;
  let mouthOpenness = 0;
  let unlockedElements = 0;
  const TOTAL_ELEMENTS = 7; // 5 trees + 2 mountains
  let unlockTimer = 0;
  let lowCalmTimer = 0;
  let lastTimestamp = 0;
  let onProgress = null;
  let onComplete = null;
  let onCalmUpdate = null;
  let expressMode = false;

  // Visual elements
  let particles = [];
  let trees = [];
  let mountains = [];
  let fireflies = [];
  let celebrationSparkles = [];
  let isCompleted = false;
  let nextElementIndex = 0;

  function init(canvasEl, callbacks, options) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    canvas.width = 390;
    canvas.height = 844;

    onProgress = callbacks.onProgress || null;
    onComplete = callbacks.onComplete || null;
    onCalmUpdate = callbacks.onCalmUpdate || null;
    expressMode = (options && options.express) || false;

    // Reset
    unlockedElements = 0;
    unlockTimer = 0;
    lowCalmTimer = 0;
    lastTimestamp = 0;
    calmScore = 0.5;
    mouthOpenness = 0;
    nextElementIndex = 0;

    // 2 soft rolling hills behind the trees
    mountains = [
      {
        x: canvas.width * 0.3,
        peakY: canvas.height * 0.55,
        baseWidth: canvas.width * 0.7,
        locked: false,
        lockedAlpha: 0,
        previewGlow: 0
      },
      {
        x: canvas.width * 0.78,
        peakY: canvas.height * 0.58,
        baseWidth: canvas.width * 0.6,
        locked: false,
        lockedAlpha: 0,
        previewGlow: 0
      }
    ];

    // 5 trees, evenly spaced
    trees = [];
    const spacing = canvas.width / 6;
    for (let i = 0; i < 5; i++) {
      trees.push({
        x: spacing * (i + 1),
        height: 150 + Math.random() * 100,
        width: 40 + Math.random() * 25,
        locked: false,
        lockedAlpha: 0,
        previewGlow: 0
      });
    }

    // Background particles
    particles = [];
    for (let i = 0; i < 30; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        size: 1 + Math.random() * 2,
        speedX: (Math.random() - 0.5) * 0.15,
        speedY: -0.05 - Math.random() * 0.1,
        alpha: Math.random() * 0.25
      });
    }

    fireflies = [];
    celebrationSparkles = [];
    isCompleted = false;
  }

  function start() {
    isRunning = true;
    lastTimestamp = performance.now();
    loop(lastTimestamp);
  }

  function stop() {
    isRunning = false;
    if (animFrame) {
      cancelAnimationFrame(animFrame);
      animFrame = null;
    }
  }

  function setCalmScore(score) {
    calmScore = score;
  }

  function setMouthOpenness(value) {
    mouthOpenness = value;
  }

  function loop(timestamp) {
    if (!isRunning) return;
    const dt = timestamp - lastTimestamp;
    lastTimestamp = timestamp;
    update(dt);
    draw();
    animFrame = requestAnimationFrame(loop);
  }

  function createCelebration() {
    // Sparkles burst from around the orb (the "moon")
    const orbX = canvas.width / 2;
    const orbY = canvas.height * 0.35;
    for (let i = 0; i < 30; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.3 + Math.random() * 1.2;
      const colors = ['#7ee8e0', '#c8fffa', '#b480c4', '#f0c060', '#ffffff'];
      celebrationSparkles.push({
        x: orbX + (Math.random() - 0.5) * 40,
        y: orbY + (Math.random() - 0.5) * 40,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.5,
        size: 1.5 + Math.random() * 2.5,
        life: 3000 + Math.random() * 1500,
        maxLife: 3000 + Math.random() * 1500,
        alpha: 1,
        twinkle: 1,
        phase: Math.random() * Math.PI * 2,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
  }

  // Get the current element to unlock and its interval
  function getCurrentTarget() {
    // Express: 5×12s + 2×22s = 104s (~1:44), leaves room for celebration within 2 min
    const treeInterval = expressMode ? 12000 : 20000;
    const mountainInterval = expressMode ? 22000 : 35000;
    if (unlockedElements < 5) {
      return { type: 'tree', index: unlockedElements, interval: treeInterval };
    } else {
      return { type: 'mountain', index: unlockedElements - 5, interval: mountainInterval };
    }
  }

  function update(dt) {
    // Constant progression timer
    unlockTimer += dt;

    const target = getCurrentTarget();

    // Preview glow on next element — builds up with timer progress
    if (unlockedElements < TOTAL_ELEMENTS) {
      const el = target.type === 'tree' ? trees[target.index] : mountains[target.index];
      if (!el.locked) {
        const glowTarget = Math.min(1, unlockTimer / target.interval);
        el.previewGlow += (glowTarget - el.previewGlow) * 0.04;
      }
    }

    // Unlock at fixed intervals
    if (unlockTimer >= target.interval && unlockedElements < TOTAL_ELEMENTS) {
      const el = target.type === 'tree' ? trees[target.index] : mountains[target.index];
      el.locked = true;
      el.previewGlow = 1;
      unlockedElements++;
      unlockTimer = 0;

      // Firefly burst
      const burstX = target.type === 'tree' ? el.x : el.x;
      const burstY = target.type === 'tree'
        ? canvas.height - el.height * 0.5 - 35
        : el.peakY + (canvas.height - 35 - el.peakY) * 0.4;

      for (let i = 0; i < (target.type === 'mountain' ? 8 : 4); i++) {
        fireflies.push({
          x: burstX + (Math.random() - 0.5) * (target.type === 'mountain' ? 160 : 80),
          y: burstY + (Math.random() - 0.5) * 60,
          angle: Math.random() * Math.PI * 2,
          speed: 0.15 + Math.random() * 0.25,
          alpha: 0,
          maxAlpha: 0.4 + Math.random() * 0.3
        });
      }

      RespiraAudio.playChime();
      if (onProgress) onProgress(unlockedElements / TOTAL_ELEMENTS);

      if (unlockedElements >= TOTAL_ELEMENTS) {
        isCompleted = true;
        createCelebration();
        RespiraAudio.playComplete();
        // Let the user admire the result for 4s before closing
        setTimeout(() => {
          if (onComplete) onComplete();
        }, 4000);
      }
    }

    // Low calm
    if (calmScore < 0.3) {
      lowCalmTimer += dt;
    } else {
      lowCalmTimer = 0;
    }

    // Particles
    const speedMod = 1 - calmScore * 0.6;
    particles.forEach(p => {
      p.x += p.speedX * speedMod;
      p.y += p.speedY * speedMod;
      if (p.y < -5) { p.y = canvas.height + 5; p.x = Math.random() * canvas.width; }
      if (p.x < -5) p.x = canvas.width + 5;
      if (p.x > canvas.width + 5) p.x = -5;
    });

    // Locked element fade
    trees.forEach(t => {
      if (t.locked && t.lockedAlpha < 1) {
        t.lockedAlpha = Math.min(1, t.lockedAlpha + 0.006);
      }
    });
    mountains.forEach(m => {
      if (m.locked && m.lockedAlpha < 1) {
        m.lockedAlpha = Math.min(1, m.lockedAlpha + 0.004);
      }
    });

    // Celebration sparkles
    celebrationSparkles = celebrationSparkles.filter(s => s.life > 0);
    celebrationSparkles.forEach(s => {
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.008; // gentle gravity
      s.life -= dt;
      s.alpha = Math.max(0, s.life / s.maxLife);
      s.twinkle = Math.sin(performance.now() * 0.008 + s.phase) * 0.5 + 0.5;
    });

    // Fireflies
    fireflies.forEach(f => {
      f.angle += 0.012;
      f.x += Math.cos(f.angle) * f.speed;
      f.y += Math.sin(f.angle * 0.7) * f.speed * 0.4;
      if (f.alpha < f.maxAlpha) f.alpha += 0.002;
    });

    if (onCalmUpdate) onCalmUpdate(calmScore, lowCalmTimer > 5000);
  }

  function draw() {
    const w = canvas.width;
    const h = canvas.height;
    const time = performance.now();
    const baseY = h - 35;

    // Background — brightness follows calm
    const brightness = 0.35 + calmScore * 0.65;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, `rgba(${Math.round(8 * brightness)}, ${Math.round(18 * brightness)}, ${Math.round(42 * brightness)}, 1)`);
    grad.addColorStop(0.7, `rgba(${Math.round(10 * brightness)}, ${Math.round(32 * brightness)}, ${Math.round(50 * brightness)}, 1)`);
    grad.addColorStop(1, `rgba(${Math.round(5 * brightness)}, ${Math.round(12 * brightness)}, ${Math.round(25 * brightness)}, 1)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Stars
    ctx.save();
    for (let i = 0; i < 25; i++) {
      const sx = (i * 97 + 23) % w;
      const sy = (i * 53 + 17) % (h * 0.35);
      const twinkle = 0.1 + Math.sin(time * 0.001 + i * 2) * 0.1;
      ctx.globalAlpha = twinkle * brightness;
      ctx.fillStyle = '#7ee8e0';
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Particles
    particles.forEach(p => {
      ctx.globalAlpha = p.alpha * (0.3 + calmScore * 0.5);
      ctx.fillStyle = '#4dd0c4';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // ---- Mountains (drawn behind trees) ----
    mountains.forEach((m, i) => {
      let glow = 0;
      if (m.locked) {
        glow = m.lockedAlpha;
      } else if (unlockedElements >= 5 && unlockedElements - 5 === i) {
        glow = m.previewGlow;
      }

      // Soft, round hill shape using cubic bezier
      const left = m.x - m.baseWidth / 2;
      const right = m.x + m.baseWidth / 2;
      ctx.beginPath();
      ctx.moveTo(left, baseY);
      ctx.bezierCurveTo(left, m.peakY, m.x - m.baseWidth * 0.05, m.peakY, m.x, m.peakY);
      ctx.bezierCurveTo(m.x + m.baseWidth * 0.05, m.peakY, right, m.peakY, right, baseY);
      ctx.closePath();

      // Mountain 0: lavender-fuchsia, Mountain 1: warm amber-orange
      if (glow > 0.05) {
        const mg = ctx.createLinearGradient(0, m.peakY, 0, baseY);
        if (i === 0) {
          // Fuchsia
          mg.addColorStop(0, `rgba(${Math.round(20 + glow * 145)}, ${Math.round(14 + glow * 55)}, ${Math.round(30 + glow * 135)}, ${0.35 + glow * 0.55})`);
          mg.addColorStop(1, `rgba(${Math.round(14 + glow * 80)}, ${Math.round(10 + glow * 28)}, ${Math.round(22 + glow * 75)}, ${0.35 + glow * 0.45})`);
        } else {
          // Warm amber-orange
          mg.addColorStop(0, `rgba(${Math.round(25 + glow * 190)}, ${Math.round(16 + glow * 110)}, ${Math.round(10 + glow * 30)}, ${0.35 + glow * 0.55})`);
          mg.addColorStop(1, `rgba(${Math.round(18 + glow * 120)}, ${Math.round(12 + glow * 60)}, ${Math.round(8 + glow * 15)}, ${0.35 + glow * 0.45})`);
        }
        ctx.fillStyle = mg;
      } else {
        ctx.fillStyle = 'rgba(6, 10, 20, 0.65)';
      }
      ctx.fill();

      // Mountain aura
      if (glow > 0.1) {
        ctx.save();
        ctx.globalAlpha = glow * 0.2;
        const auraR = m.baseWidth * 0.5 + glow * 40;
        const auraY = m.peakY + (baseY - m.peakY) * 0.35;
        const ag = ctx.createRadialGradient(m.x, auraY, 0, m.x, auraY, auraR);
        if (i === 0) {
          ag.addColorStop(0, 'rgba(180, 90, 180, 0.4)');
          ag.addColorStop(1, 'rgba(160, 70, 160, 0)');
        } else {
          ag.addColorStop(0, 'rgba(215, 140, 50, 0.4)');
          ag.addColorStop(1, 'rgba(200, 120, 40, 0)');
        }
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(m.x, auraY, auraR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });

    // Ground
    ctx.fillStyle = 'rgba(3, 8, 18, 0.7)';
    ctx.fillRect(0, baseY, w, 35);

    // ---- Trees (drawn in front of mountains) ----
    trees.forEach((t, i) => {
      const trunkH = t.height * 0.35;
      const canopyH = t.height * 0.65;

      let glow = 0;
      if (t.locked) {
        glow = t.lockedAlpha;
      } else if (unlockedElements < 5 && i === unlockedElements) {
        glow = t.previewGlow;
      }

      // Trunk
      ctx.fillStyle = glow > 0.05
        ? `rgba(${Math.round(8 + glow * 35)}, ${Math.round(50 + glow * 90)}, ${Math.round(40 + glow * 70)}, ${0.4 + glow * 0.6})`
        : 'rgba(6, 12, 25, 0.9)';
      ctx.fillRect(t.x - t.width * 0.07, baseY - trunkH, t.width * 0.14, trunkH);

      // Canopy
      ctx.beginPath();
      ctx.moveTo(t.x - t.width * 0.5, baseY - trunkH + 8);
      ctx.lineTo(t.x + t.width * 0.5, baseY - trunkH + 8);
      ctx.lineTo(t.x, baseY - trunkH - canopyH);
      ctx.closePath();

      if (glow > 0.05) {
        const tg = ctx.createLinearGradient(0, baseY - trunkH - canopyH, 0, baseY - trunkH + 8);
        tg.addColorStop(0, `rgba(${Math.round(15 + glow * 65)}, ${Math.round(90 + glow * 110)}, ${Math.round(70 + glow * 90)}, ${0.25 + glow * 0.65})`);
        tg.addColorStop(1, `rgba(${Math.round(10 + glow * 45)}, ${Math.round(55 + glow * 80)}, ${Math.round(45 + glow * 60)}, ${0.3 + glow * 0.6})`);
        ctx.fillStyle = tg;
      } else {
        ctx.fillStyle = 'rgba(5, 10, 22, 0.85)';
      }
      ctx.fill();

      // Aura
      if (glow > 0.1) {
        ctx.save();
        ctx.globalAlpha = glow * 0.2;
        const auraR = t.width * 1.5 + glow * t.width;
        const auraY = baseY - t.height * 0.5;
        const ag = ctx.createRadialGradient(t.x, auraY, 0, t.x, auraY, auraR);
        ag.addColorStop(0, 'rgba(77, 208, 196, 0.4)');
        ag.addColorStop(1, 'rgba(77, 208, 196, 0)');
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(t.x, auraY, auraR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });

    // Fireflies
    fireflies.forEach(f => {
      ctx.save();
      ctx.globalAlpha = f.alpha * (0.4 + Math.sin(time * 0.004 + f.x) * 0.4);
      ctx.fillStyle = '#7ee8e0';
      ctx.beginPath();
      ctx.arc(f.x, f.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      const fg = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 10);
      fg.addColorStop(0, 'rgba(126, 232, 224, 0.2)');
      fg.addColorStop(1, 'rgba(126, 232, 224, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // ---- Main orb — responds directly to mouth/breathing ----
    const orbX = w / 2;
    const orbY = h * 0.35;
    const mouthContrib = mouthOpenness * 30;
    const calmContrib = calmScore * 25;
    const orbSize = 18 + mouthContrib + calmContrib;

    // Outer glow
    ctx.save();
    const glowR = orbSize * 3;
    const og = ctx.createRadialGradient(orbX, orbY, 0, orbX, orbY, glowR);
    og.addColorStop(0, `rgba(77, 208, 196, ${0.04 + calmScore * 0.18})`);
    og.addColorStop(0.5, `rgba(77, 208, 196, ${calmScore * 0.06})`);
    og.addColorStop(1, 'rgba(77, 208, 196, 0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(orbX, orbY, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Body
    const ig = ctx.createRadialGradient(orbX, orbY, 0, orbX, orbY, orbSize);
    ig.addColorStop(0, `rgba(200, 255, 250, ${0.35 + calmScore * 0.5})`);
    ig.addColorStop(0.4, `rgba(126, 232, 224, ${0.15 + calmScore * 0.25})`);
    ig.addColorStop(1, 'rgba(77, 208, 196, 0)');
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbSize, 0, Math.PI * 2);
    ctx.fill();

    // Core
    ctx.fillStyle = `rgba(220, 255, 252, ${0.4 + calmScore * 0.5})`;
    ctx.beginPath();
    ctx.arc(orbX, orbY, 3 + calmScore * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Celebration sparkles
    celebrationSparkles.forEach(s => {
      ctx.save();
      ctx.globalAlpha = s.alpha * s.twinkle;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
      // Tiny glow around each sparkle
      ctx.globalAlpha = s.alpha * s.twinkle * 0.3;
      const sg = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.size * 4);
      sg.addColorStop(0, s.color);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  return {
    init,
    start,
    stop,
    setCalmScore,
    setMouthOpenness,
    getUnlockedCount: () => unlockedElements
  };
})();

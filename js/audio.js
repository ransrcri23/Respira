/* ========================================
   Respira — Audio Module
   Procedural ambient music with Web Audio API
   ======================================== */

const RespiraAudio = (() => {
  let ctx = null;
  let masterGain = null;
  let ambientNodes = [];
  let isMuted = false;
  let isPlaying = false;
  let melodyInterval = null;

  function init() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.45;
    masterGain.connect(ctx.destination);
  }

  function resume() {
    if (ctx && ctx.state === 'suspended') {
      ctx.resume();
    }
  }

  // ---- Ambient Drone ----

  function createDrone(freq, detune, volume, waveType) {
    const osc = ctx.createOscillator();
    osc.type = waveType || 'sine';
    osc.frequency.value = freq;
    osc.detune.value = detune;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    // Slow LFO for gentle movement
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.04 + Math.random() * 0.04;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = volume * 0.25;

    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);

    osc.connect(gain);
    gain.connect(masterGain);

    osc.start();
    lfo.start();

    // Fade in
    gain.gain.setTargetAtTime(volume, ctx.currentTime, 2);

    return { osc, gain, lfo, lfoGain, targetVolume: volume };
  }

  function startAmbient(type) {
    init();
    resume();
    stopAmbient();

    if (type === 'forest') {
      // Forest — only low pad, melody carries the music
      ambientNodes.push(createDrone(65, 0, 0.03));         // Very subtle low pad
      ambientNodes.push(createDrone(98, -5, 0.02));

      // Gentle melodic notes that drift in and out
      startMelody([261.6, 293.7, 329.6, 392, 329.6, 293.7], 4500);

    } else if (type === 'ocean') {
      // Ocean — only low pad + wave noise, melody carries the music
      ambientNodes.push(createDrone(55, 0, 0.03));
      ambientNodes.push(createDrone(82.4, -3, 0.02));

      // Slower, deeper melody
      startMelody([220, 247, 261.6, 330, 293.7, 247], 5500);

      // Wave noise
      createWaveNoise();
    }

    isPlaying = true;
  }

  // ---- Drifting melody — single notes that float in gently ----

  function startMelody(notes, interval) {
    let noteIndex = 0;

    function playNote() {
      if (!ctx || !isPlaying || isMuted) return;

      const freq = notes[noteIndex % notes.length];
      noteIndex++;

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;

      // Soft envelope: slow attack, long sustain, slow release
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const t = ctx.currentTime;
      gain.gain.setTargetAtTime(0.04, t, 0.8);            // slow fade in
      gain.gain.setTargetAtTime(0, t + interval * 0.001 * 0.5, 1.5); // slow fade out

      osc.connect(gain);
      gain.connect(masterGain);

      osc.start(t);
      osc.stop(t + interval * 0.001 + 2);
    }

    // Start first note after a brief delay
    setTimeout(playNote, 2000);
    melodyInterval = setInterval(playNote, interval);
  }

  function createWaveNoise() {
    const bufferSize = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.5;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 250;
    filter.Q.value = 1;

    // LFO on filter frequency for wave-like movement
    const waveLfo = ctx.createOscillator();
    waveLfo.type = 'sine';
    waveLfo.frequency.value = 0.08;
    const waveLfoGain = ctx.createGain();
    waveLfoGain.gain.value = 120;
    waveLfo.connect(waveLfoGain);
    waveLfoGain.connect(filter.frequency);

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0;
    noiseGain.gain.setTargetAtTime(0.06, ctx.currentTime, 3);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(masterGain);

    noise.start();
    waveLfo.start();

    ambientNodes.push({
      osc: noise, gain: noiseGain,
      lfo: waveLfo, lfoGain: waveLfoGain,
      extra: filter
    });
  }

  function stopAmbient() {
    ambientNodes.forEach(node => {
      if (node.gain) {
        node.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.5);
      }
      setTimeout(() => {
        try { node.osc.stop(); } catch (e) {}
        try { node.lfo.stop(); } catch (e) {}
      }, 2000);
    });
    ambientNodes = [];
    isPlaying = false;

    if (melodyInterval) {
      clearInterval(melodyInterval);
      melodyInterval = null;
    }
  }

  // ---- Respond to calmScore ----

  function updateWithCalmScore(score) {
    if (!ctx || !isPlaying || isMuted) return;

    // Master volume responds to calm
    const targetVol = 0.35 + score * 0.15;
    masterGain.gain.setTargetAtTime(targetVol, ctx.currentTime, 0.5);

    // Brighten higher harmonics when calm
    ambientNodes.forEach((node, i) => {
      if (node.targetVolume && i >= 3) {
        const boost = node.targetVolume * (0.6 + score * 0.7);
        node.gain.gain.setTargetAtTime(boost, ctx.currentTime, 1);
      }
    });
  }

  // ---- Success chime ----

  function playChime() {
    if (!ctx) return;
    resume();

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 523.25; // C5

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = 659.25; // E5

    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(0.12, ctx.currentTime, 0.05);
    gain.gain.setTargetAtTime(0, ctx.currentTime + 0.3, 0.5);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(masterGain);

    osc.start(ctx.currentTime);
    osc2.start(ctx.currentTime + 0.05);
    osc.stop(ctx.currentTime + 1.5);
    osc2.stop(ctx.currentTime + 1.5);
  }

  // ---- Level complete sound ----

  function playComplete() {
    if (!ctx) return;
    resume();

    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;

      const gain = ctx.createGain();
      gain.gain.value = 0;
      const t = ctx.currentTime + i * 0.2;
      gain.gain.setTargetAtTime(0.1, t, 0.05);
      gain.gain.setTargetAtTime(0, t + 0.4, 0.6);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(t);
      osc.stop(t + 2);
    });
  }

  // ---- Mute toggle ----

  function toggleMute() {
    isMuted = !isMuted;
    if (masterGain) {
      masterGain.gain.setTargetAtTime(isMuted ? 0 : 0.45, ctx.currentTime, 0.2);
    }
    return isMuted;
  }

  function getMuted() {
    return isMuted;
  }

  return {
    init,
    resume,
    startAmbient,
    stopAmbient,
    updateWithCalmScore,
    playChime,
    playComplete,
    toggleMute,
    getMuted
  };
})();

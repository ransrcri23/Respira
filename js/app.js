/* ========================================
   Respira — App Controller
   High-fidelity prototype: always demo mode (silent)
   ======================================== */

(() => {
  // ---- Global State ----
  const appState = {
    currentScreen: 'splash',
    isFirstTime: true,
    currentLevel: null,       // 1 | 2 | 'express'
    sessionStartTime: null,
    sessionCalmScores: [],
    sessionCalmAverage: 0,
    levelProgress: 0,
    levelStartTime: null,     // for breathing guide sync
  };

  // ---- DOM Refs ----
  const screens = {};
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // ---- Init ----
  function init() {
    $$('.screen').forEach(s => {
      screens[s.id.replace('screen-', '')] = s;
    });

    appState.isFirstTime = !localStorage.getItem('respira_onboarded');

    setupSplash();
    setupOnboarding();
    setupCalibration();
    setupMenu();
    setupGame();
    setupClosing();

    showScreen('splash');
  }

  // ---- Screen Navigation ----
  function showScreen(name) {
    appState.currentScreen = name;
    Object.values(screens).forEach(s => s.classList.remove('active'));
    if (screens[name]) {
      screens[name].classList.add('active');
    }
  }

  // ---- Splash ----
  function setupSplash() {
    const btnStart = $('#btn-splash-start');
    const btnContinue = $('#btn-splash-continue');
    const btnExpress = $('#btn-splash-express');

    if (appState.isFirstTime) {
      btnStart.style.display = 'block';
      btnContinue.style.display = 'none';
    } else {
      btnStart.style.display = 'none';
      btnContinue.style.display = 'block';
    }

    setTimeout(() => { btnExpress.style.opacity = '1'; }, 2000);

    btnStart.addEventListener('click', () => {
      RespiraAudio.init();
      showScreen('onboarding');
    });

    btnContinue.addEventListener('click', () => {
      RespiraAudio.init();
      showScreen('menu');
    });

    btnExpress.addEventListener('click', () => {
      RespiraAudio.init();
      startExpress();
    });
  }

  // ---- Onboarding ----
  function setupOnboarding() {
    let currentCard = 0;
    const cards = $$('.onboarding-card');

    animateBreathingWave();

    $$('.btn-onboarding-next').forEach((btn) => {
      btn.addEventListener('click', () => {
        cards[currentCard].classList.remove('active');
        currentCard++;

        if (currentCard < cards.length) {
          cards[currentCard].classList.add('active');
        } else {
          localStorage.setItem('respira_onboarded', 'true');
          appState.isFirstTime = false;
          startSimulatedCalibration();
        }
      });
    });
  }

  function animateBreathingWave() {
    const canvas = $('#breathing-wave-icon');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    function draw() {
      ctx.clearRect(0, 0, w, h);
      const t = performance.now() * 0.002;

      ctx.strokeStyle = 'rgba(77, 208, 196, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x < w; x++) {
        const y = h / 2 + Math.sin(x * 0.06 + t) * 12 * Math.sin(t * 0.3);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      if (appState.currentScreen === 'onboarding' || appState.currentScreen === 'splash') {
        requestAnimationFrame(draw);
      }
    }
    draw();
  }

  // ---- Simulated Calibration ----
  function setupCalibration() {
    $('#btn-calibration-done').addEventListener('click', () => {
      showScreen('menu');
    });
  }

  function startSimulatedCalibration() {
    showScreen('calibration');

    const progressBar = $('#calibration-progress');
    const statusText = $('#calibration-status');
    const btnDone = $('#btn-calibration-done');
    const circleCanvas = $('#calibration-circle');
    const circleCtx = circleCanvas.getContext('2d');
    const instructionEl = $('.calibration-instruction');

    btnDone.style.display = 'none';
    statusText.textContent = '';
    progressBar.style.width = '0%';
    instructionEl.textContent = 'Respirá con normalidad: inhalá por la nariz y exhalá por la boca.';

    const isExpress = appState.currentLevel === 'express';
    const duration = isExpress ? 6000 : 12000;
    const startTime = Date.now();

    // Animated circle — simulates detecting breathing
    function drawCircle() {
      const w = circleCanvas.width;
      const h = circleCanvas.height;
      circleCtx.clearRect(0, 0, w, h);

      const elapsed = Date.now() - startTime;
      const t = performance.now() * 0.001;

      // Simulate "detected" mouth openness with a breathing-like cycle
      const simBreath = (Math.sin(elapsed * 0.0012) + 1) / 2;

      // Outer reference ring
      circleCtx.strokeStyle = 'rgba(77, 208, 196, 0.2)';
      circleCtx.lineWidth = 2;
      circleCtx.beginPath();
      circleCtx.arc(w / 2, h / 2, 70, 0, Math.PI * 2);
      circleCtx.stroke();

      // Responsive inner circle — reacts to simulated breathing
      const vizR = 30 + simBreath * 40;
      const grad = circleCtx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, vizR);
      grad.addColorStop(0, `rgba(77, 208, 196, ${0.15 + simBreath * 0.25})`);
      grad.addColorStop(0.7, 'rgba(77, 208, 196, 0.05)');
      grad.addColorStop(1, 'rgba(77, 208, 196, 0)');
      circleCtx.fillStyle = grad;
      circleCtx.beginPath();
      circleCtx.arc(w / 2, h / 2, vizR, 0, Math.PI * 2);
      circleCtx.fill();

      // Core dot
      circleCtx.fillStyle = `rgba(126, 232, 224, ${0.3 + simBreath * 0.4})`;
      circleCtx.beginPath();
      circleCtx.arc(w / 2, h / 2, 4, 0, Math.PI * 2);
      circleCtx.fill();

      if (appState.currentScreen === 'calibration') {
        requestAnimationFrame(drawCircle);
      }
    }
    drawCircle();

    // Progress bar animation
    function updateProgress() {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(1, elapsed / duration);
      progressBar.style.width = (progress * 100) + '%';

      if (progress < 1) {
        requestAnimationFrame(updateProgress);
      } else {
        statusText.textContent = 'Listo. Ya conocemos tu ritmo natural.';
        btnDone.style.display = 'block';
        btnDone.textContent = 'Comenzar a jugar';

        if (isExpress) {
          setTimeout(() => startLevel('express'), 800);
        } else if (appState.currentLevel) {
          btnDone.onclick = () => startLevel(appState.currentLevel);
        } else {
          btnDone.onclick = () => showScreen('menu');
        }
      }
    }
    updateProgress();
  }

  // ---- Menu ----
  function setupMenu() {
    $$('.level-card .btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const level = parseInt(btn.dataset.level);
        startLevel(level);
      });
    });

    $('#btn-menu-express').addEventListener('click', () => {
      startExpress();
    });
  }

  // ---- Express ----
  function startExpress() {
    appState.currentLevel = 'express';
    if (appState.isFirstTime) {
      // Will go through onboarding first, then calibration
      showScreen('onboarding');
    } else {
      startSimulatedCalibration();
    }
  }

  // ---- Game ----
  let gameLoop = null;
  let currentLevelModule = null;
  let breathingGuideAnim = null;

  function setupGame() {
    $('#btn-mute').addEventListener('click', () => {
      const muted = RespiraAudio.toggleMute();
      $('#btn-mute').classList.toggle('muted', muted);
    });

    $('#btn-end-session').addEventListener('click', () => {
      $('#confirm-exit').style.display = 'flex';
    });

    $('#btn-cancel-exit').addEventListener('click', () => {
      $('#confirm-exit').style.display = 'none';
    });

    $('#btn-confirm-exit').addEventListener('click', () => {
      $('#confirm-exit').style.display = 'none';
      endLevel(false);
    });

    // Camera error screen — demo mode button (just in case)
    $('#btn-demo-mode').addEventListener('click', () => {
      appState.currentLevel = appState.currentLevel || 1;
      startSimulatedCalibration();
    });

    $('#btn-close-privacy').addEventListener('click', () => {
      $('#privacy-tooltip').style.display = 'none';
    });
  }

  function startLevel(level) {
    appState.currentLevel = level;
    appState.sessionStartTime = Date.now();
    appState.sessionCalmScores = [];
    appState.levelProgress = 0;

    showScreen('level');

    // Reset demo timer so simulation starts fresh
    Detection.resetDemoTimer();
    appState.levelStartTime = Date.now();

    // Never show demo badge — prototype looks real
    $('#demo-badge').style.display = 'none';

    const canvas = $('#game-canvas');
    const isExpress = level === 'express';
    const actualLevel = isExpress ? 1 : level;

    RespiraAudio.startAmbient(actualLevel === 1 ? 'forest' : 'ocean');

    const callbacks = {
      onProgress: (progress) => {
        appState.levelProgress = progress;
      },
      onComplete: () => {
        endLevel(true);
      },
      onCalmUpdate: (score, showSuggestion) => {
        const suggestionEl = $('#game-suggestion');
        if (showSuggestion) {
          const suggestions = [
            'Intentá exhalar un poco más despacio',
            'Soltá los hombros si podés',
            'Casi llegás, seguí respirando'
          ];
          const idx = Math.floor(Date.now() / 10000) % suggestions.length;
          $('#suggestion-text').textContent = suggestions[idx];
          suggestionEl.style.display = 'block';
        } else {
          suggestionEl.style.display = 'none';
        }

        RespiraAudio.updateWithCalmScore(score);
        appState.sessionCalmScores.push(score);
      }
    };

    if (actualLevel === 1) {
      currentLevelModule = Level1;
      Level1.init(canvas, callbacks, { express: isExpress });
      Level1.start();
    } else {
      currentLevelModule = Level2;
      Level2.init(canvas, callbacks);
      Level2.start();
    }

    // Express timer (display only — level completes on its own)
    if (isExpress) {
      const timerEl = $('#game-timer');
      timerEl.style.display = 'block';
      const expressStart = Date.now();
      const expressDuration = 120000;

      function updateTimer() {
        if (appState.currentScreen !== 'level') return;
        const remaining = Math.max(0, expressDuration - (Date.now() - expressStart));
        const mins = Math.floor(remaining / 60000);
        const secs = Math.floor((remaining % 60000) / 1000);
        timerEl.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;

        if (remaining > 0) {
          requestAnimationFrame(updateTimer);
        }
      }
      updateTimer();
    } else {
      $('#game-timer').style.display = 'none';
    }

    // Show breathing guide
    startBreathingGuide();

    startGameLoop();
  }

  // ---- Breathing Guide (synced with demo simulation) ----

  function startBreathingGuide() {
    const guideEl = $('#breathing-guide');
    const guideCanvas = $('#breathing-guide-canvas');
    const guideText = $('#breathing-guide-text');
    const guideCtx = guideCanvas.getContext('2d');

    guideEl.style.display = 'flex';

    function drawGuide() {
      if (appState.currentScreen !== 'level') {
        guideEl.style.display = 'none';
        return;
      }

      const w = guideCanvas.width;
      const h = guideCanvas.height;
      guideCtx.clearRect(0, 0, w, h);

      // Use exact same timing as Detection.getDemoMouthOpenness()
      // which uses: Math.sin(elapsed * 0.0008)
      const elapsed = Date.now() - appState.levelStartTime;
      const sinVal = Math.sin(elapsed * 0.0008);
      const cycle = (sinVal + 1) / 2; // 0 to 1

      // Ring expands on exhale (cycle high), contracts on inhale (cycle low)
      const minR = 8;
      const maxR = 18;
      const r = minR + cycle * (maxR - minR);

      // Ring
      guideCtx.strokeStyle = `rgba(77, 208, 196, ${0.2 + cycle * 0.25})`;
      guideCtx.lineWidth = 1.5;
      guideCtx.beginPath();
      guideCtx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
      guideCtx.stroke();

      // Inner glow
      const grad = guideCtx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, r);
      grad.addColorStop(0, `rgba(77, 208, 196, ${0.03 + cycle * 0.06})`);
      grad.addColorStop(1, 'rgba(77, 208, 196, 0)');
      guideCtx.fillStyle = grad;
      guideCtx.beginPath();
      guideCtx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
      guideCtx.fill();

      // Text synced with ring DIRECTION, not position
      // cosVal > 0 = ring expanding (exhale), cosVal < 0 = ring contracting (inhale)
      const cosVal = Math.cos(elapsed * 0.0008);
      if (cosVal > 0.25) {
        guideText.textContent = 'Exhalá';
        guideText.style.opacity = Math.min(1, (cosVal - 0.25) * 2);
      } else if (cosVal < -0.25) {
        guideText.textContent = 'Inhalá';
        guideText.style.opacity = Math.min(1, (-cosVal - 0.25) * 2);
      } else {
        guideText.style.opacity = '0';
      }

      breathingGuideAnim = requestAnimationFrame(drawGuide);
    }
    drawGuide();
  }

  function stopBreathingGuide() {
    if (breathingGuideAnim) {
      cancelAnimationFrame(breathingGuideAnim);
      breathingGuideAnim = null;
    }
    const guideEl = $('#breathing-guide');
    if (guideEl) guideEl.style.display = 'none';
  }

  // ---- Game Loop (always demo) ----

  function startGameLoop() {
    function tick() {
      if (appState.currentScreen !== 'level') return;

      const calmScore = Detection.getDemoCalmScore();
      const mouthOpenness = Detection.getDemoMouthOpenness();

      if (currentLevelModule) {
        currentLevelModule.setCalmScore(calmScore);
        currentLevelModule.setMouthOpenness(mouthOpenness);
      }

      gameLoop = requestAnimationFrame(tick);
    }
    tick();
  }

  function endLevel(completed) {
    if (currentLevelModule) {
      currentLevelModule.stop();
      currentLevelModule = null;
    }
    if (gameLoop) {
      cancelAnimationFrame(gameLoop);
      gameLoop = null;
    }
    stopBreathingGuide();
    RespiraAudio.stopAmbient();

    if (appState.sessionCalmScores.length > 0) {
      const sum = appState.sessionCalmScores.reduce((a, b) => a + b, 0);
      appState.sessionCalmAverage = sum / appState.sessionCalmScores.length;
    }

    if (appState.currentLevel === 'express') {
      showScreen('express-closing');
    } else {
      showClosing();
    }
  }

  // ---- Closing ----
  function setupClosing() {
    $('#btn-play-another').addEventListener('click', () => {
      showScreen('menu');
    });

    $('#btn-finish').addEventListener('click', () => {
      showScreen('splash');
      $('#btn-splash-start').style.display = 'none';
      $('#btn-splash-continue').style.display = 'block';
    });

    $('#btn-express-close').addEventListener('click', () => {
      showScreen('splash');
      $('#btn-splash-start').style.display = 'none';
      $('#btn-splash-continue').style.display = 'block';
    });
  }

  function showClosing() {
    const title = $('#closing-title');
    const body = $('#closing-body');
    const insightsEl = $('#closing-insights');

    if (appState.currentLevel === 1) {
      title.textContent = 'Hiciste algo bueno por vos hoy';
      body.textContent = 'Pasaste tiempo en el bosque tranquilo. Llevá esa calma contigo.';
    } else {
      title.textContent = 'Llegaste a tu destino';
      body.textContent = 'Tu respiración iluminó el camino. Esa calma viaja con vos.';
    }

    // Build insights based on level
    const insights = [];
    const checkIcon = '<svg width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7"/><path d="M5 8l2 2 4-4"/></svg>';

    if (appState.currentLevel === 1) {
      insights.push(`<strong>Ritmo respiratorio:</strong> tu respiración se volvió más lenta y profunda conforme avanzaste.`);
      insights.push(`<strong>Relajación facial:</strong> tus músculos faciales se relajaron durante la sesión.`);
      insights.push(`<strong>Constancia:</strong> mantuviste un nivel de calma estable la mayor parte del tiempo.`);
    } else {
      insights.push(`<strong>Ritmo respiratorio:</strong> tu respiración se volvió más lenta y profunda durante el viaje.`);
      insights.push(`<strong>Relajación facial:</strong> tus músculos faciales se fueron soltando a lo largo del recorrido.`);
      insights.push(`<strong>Constancia:</strong> mantuviste la calma de forma estable mientras el paisaje se iluminaba.`);
    }

    insightsEl.innerHTML = insights.map(text =>
      `<div class="closing-insight-item">
        <span class="insight-icon">${checkIcon}</span>
        <span class="insight-text">${text}</span>
      </div>`
    ).join('');

    showScreen('closing');
  }

  document.addEventListener('DOMContentLoaded', init);
})();

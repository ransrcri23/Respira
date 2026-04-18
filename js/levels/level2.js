/* ========================================
   Respira — Level 2: El Camino Tranquilo

   Top-down view of a zigzag road.
   A car drives continuously along it.
   Scenery on both sides illuminates as the car passes.
   5 stops, ~35s each = ~175s total (~2:55).
   Victory: car reaches destination with celebration.
   ======================================== */

const Level2 = (() => {
  let canvas, ctx;
  let animFrame = null;
  let isRunning = false;

  // Game state
  let calmScore = 0.5;
  let mouthOpenness = 0;
  let onProgress = null;
  let onComplete = null;
  let onCalmUpdate = null;
  let lowCalmTimer = 0;
  let lastTimestamp = 0;

  // Road & car
  let roadPoints = [];       // waypoints the car follows
  let totalRoadLength = 0;
  let carDistance = 0;        // distance traveled along road
  let carSpeed = 0;           // computed from segment timing
  let stopsReached = 0;
  const TOTAL_STOPS = 5;
  let stopPositions = [];     // distances along road where stops are
  let isCompleted = false;
  let victoryTimer = 0;
  let celebrationSparkles = [];

  // Scenery elements
  let sceneryItems = [];      // trees, houses, rocks, flowers along the road
  let scrollOffset = 0;       // camera scroll

  // Road config
  const ROAD_WIDTH = 36;
  const SEGMENT_TIME = 35000; // 35s per segment
  const STOP_COLORS = [
    { r: 220, g: 60, b: 60 },    // Red
    { r: 230, g: 190, b: 40 },   // Yellow
    { r: 50, g: 190, b: 80 },    // Green
    { r: 60, g: 120, b: 220 },   // Blue
    { r: 160, g: 70, b: 200 }    // Purple
  ];

  function init(canvasEl, callbacks) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    canvas.width = 390;
    canvas.height = 844;

    onProgress = callbacks.onProgress || null;
    onComplete = callbacks.onComplete || null;
    onCalmUpdate = callbacks.onCalmUpdate || null;

    calmScore = 0.5;
    mouthOpenness = 0;
    lowCalmTimer = 0;
    lastTimestamp = 0;
    carDistance = 0;
    stopsReached = 0;
    isCompleted = false;
    victoryTimer = 0;
    celebrationSparkles = [];
    scrollOffset = 0;

    buildRoad();
    buildScenery();
  }

  function buildRoad() {
    // Generate zigzag waypoints going upward
    // The road is much taller than the canvas — camera scrolls to follow car
    roadPoints = [];
    const segmentHeight = 500; // vertical pixels per zigzag segment
    const totalSegments = TOTAL_STOPS + 1; // one extra so car finishes past last stop
    const roadHeight = segmentHeight * totalSegments;

    // Start at bottom center
    let y = roadHeight;
    const leftX = 80;
    const rightX = canvas.width - 80;
    let goingRight = true;

    roadPoints.push({ x: canvas.width / 2, y: y });

    for (let i = 0; i < totalSegments; i++) {
      const targetX = goingRight ? rightX : leftX;
      const midY = y - segmentHeight * 0.5;
      const topY = y - segmentHeight;

      // Curve through middle point then to the other side
      // We'll store dense points for smooth interpolation
      const steps = 40;
      const startX = roadPoints[roadPoints.length - 1].x;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        // Smooth S-curve using cubic easing
        const easedT = t * t * (3 - 2 * t);
        const px = startX + (targetX - startX) * easedT;
        const py = y - segmentHeight * t;
        roadPoints.push({ x: px, y: py });
      }

      y = topY;
      goingRight = !goingRight;
    }

    // Compute cumulative distances
    totalRoadLength = 0;
    for (let i = 1; i < roadPoints.length; i++) {
      const dx = roadPoints[i].x - roadPoints[i - 1].x;
      const dy = roadPoints[i].y - roadPoints[i - 1].y;
      totalRoadLength += Math.sqrt(dx * dx + dy * dy);
    }

    // Stop positions: evenly spaced along the road
    stopPositions = [];
    for (let i = 1; i <= TOTAL_STOPS; i++) {
      stopPositions.push((totalRoadLength / (TOTAL_STOPS + 0.3)) * i);
    }

    // Car speed: total distance / total time
    carSpeed = totalRoadLength / (SEGMENT_TIME * TOTAL_STOPS);
  }

  function buildScenery() {
    sceneryItems = [];
    const types = ['tree', 'house', 'rock', 'flower', 'bush'];

    // Place items along the road on both sides
    for (let i = 5; i < roadPoints.length - 5; i += 3) {
      const pt = roadPoints[i];
      // Get road direction for perpendicular offset
      const next = roadPoints[Math.min(i + 3, roadPoints.length - 1)];
      const dx = next.x - pt.x;
      const dy = next.y - pt.y;
      const len = Math.sqrt(dx * dx + dy * dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      // Both sides
      for (let side = -1; side <= 1; side += 2) {
        if (Math.random() > 0.55) continue; // not every spot gets an item
        const offset = ROAD_WIDTH + 15 + Math.random() * 50;
        const type = types[Math.floor(Math.random() * types.length)];
        sceneryItems.push({
          x: pt.x + nx * offset * side,
          y: pt.y + ny * offset * side,
          type: type,
          size: 6 + Math.random() * 10,
          glow: 0,
          color: Math.random(),
          side: side
        });
      }
    }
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

  function setCalmScore(score) { calmScore = score; }
  function setMouthOpenness(value) { mouthOpenness = value; }

  function loop(timestamp) {
    if (!isRunning) return;
    const dt = timestamp - lastTimestamp;
    lastTimestamp = timestamp;
    update(dt);
    draw();
    animFrame = requestAnimationFrame(loop);
  }

  // ---- Get car position from distance along road ----
  function getPositionAtDistance(dist) {
    let remaining = dist;
    for (let i = 1; i < roadPoints.length; i++) {
      const dx = roadPoints[i].x - roadPoints[i - 1].x;
      const dy = roadPoints[i].y - roadPoints[i - 1].y;
      const segLen = Math.sqrt(dx * dx + dy * dy);
      if (remaining <= segLen) {
        const t = remaining / segLen;
        return {
          x: roadPoints[i - 1].x + dx * t,
          y: roadPoints[i - 1].y + dy * t,
          angle: Math.atan2(dy, dx)
        };
      }
      remaining -= segLen;
    }
    const last = roadPoints[roadPoints.length - 1];
    return { x: last.x, y: last.y, angle: 0 };
  }

  function update(dt) {
    if (isCompleted) {
      victoryTimer += dt;
      celebrationSparkles = celebrationSparkles.filter(s => s.life > 0);
      celebrationSparkles.forEach(s => {
        s.x += s.vx; s.y += s.vy; s.vy += 0.006;
        s.life -= dt;
        s.alpha = Math.max(0, s.life / s.maxLife);
        s.twinkle = Math.sin(performance.now() * 0.008 + s.phase) * 0.5 + 0.5;
      });
      return;
    }

    // Advance car
    carDistance += carSpeed * dt;

    // Check stops
    if (stopsReached < TOTAL_STOPS && carDistance >= stopPositions[stopsReached]) {
      stopsReached++;
      RespiraAudio.playChime();
      if (onProgress) onProgress(stopsReached / TOTAL_STOPS);

      if (stopsReached >= TOTAL_STOPS) {
        isCompleted = true;
        victoryTimer = 0;
        createCelebration();
        RespiraAudio.playComplete();
        setTimeout(() => {
          if (onComplete) onComplete();
        }, 4000);
      }
    }

    // Illuminate scenery near the car
    const carPos = getPositionAtDistance(carDistance);
    sceneryItems.forEach(item => {
      const dx = item.x - carPos.x;
      const dy = item.y - carPos.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 120) {
        const intensity = 1 - dist / 120;
        item.glow = Math.min(1, item.glow + intensity * 0.025);
      }
    });

    // Camera scroll — follow the car
    const carScreen = carPos.y;
    scrollOffset = carScreen - canvas.height * 0.6;

    // Low calm
    if (calmScore < 0.3) {
      lowCalmTimer += dt;
    } else {
      lowCalmTimer = 0;
    }

    if (onCalmUpdate) onCalmUpdate(calmScore, lowCalmTimer > 5000);
  }

  function createCelebration() {
    const carPos = getPositionAtDistance(carDistance);
    const screenY = carPos.y - scrollOffset;
    const colors = ['#7ee8e0', '#ffe082', '#ffffff', '#4dd0c4', '#ffcc80', '#c8fffa'];
    for (let i = 0; i < 30; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.3 + Math.random() * 1.2;
      celebrationSparkles.push({
        x: carPos.x + (Math.random() - 0.5) * 30,
        y: screenY + (Math.random() - 0.5) * 30,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.4,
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

  // ======================== DRAW ========================

  function draw() {
    const w = canvas.width;
    const h = canvas.height;
    const time = performance.now();

    // Background — dark landscape that brightens with calm
    const brightness = 0.3 + calmScore * 0.5;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, `rgba(${Math.round(8 * brightness)}, ${Math.round(15 * brightness)}, ${Math.round(30 * brightness)}, 1)`);
    grad.addColorStop(1, `rgba(${Math.round(5 * brightness)}, ${Math.round(10 * brightness)}, ${Math.round(22 * brightness)}, 1)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Stars
    ctx.save();
    for (let i = 0; i < 30; i++) {
      const sx = (i * 97 + 23) % w;
      const sy = (i * 53 + 17) % h;
      const twinkle = 0.08 + Math.sin(time * 0.001 + i * 2.3) * 0.08;
      ctx.globalAlpha = twinkle * brightness;
      ctx.fillStyle = '#7ee8e0';
      ctx.beginPath();
      ctx.arc(sx, sy, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(0, -scrollOffset);

    // Draw road
    drawRoad(w, time);

    // Draw scenery
    drawSceneryItems(time);

    // Draw stop markers
    drawStops();

    // Draw car
    if (!isCompleted || victoryTimer < 3000) {
      drawCar(time);
    }

    ctx.restore();

    // Draw celebration sparkles (screen space)
    celebrationSparkles.forEach(s => {
      ctx.save();
      ctx.globalAlpha = s.alpha * s.twinkle;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = s.alpha * s.twinkle * 0.25;
      const sg = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.size * 3.5);
      sg.addColorStop(0, s.color);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Progress indicator HUD — bottom center
    drawProgressHUD(w, h);
  }

  function drawProgressHUD(w, h) {
    const dotR = 5;
    const gap = 18;
    const totalHeight = (TOTAL_STOPS - 1) * gap;
    const x = w - 24;
    const startY = 80;

    // Connecting line (vertical)
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, startY);
    ctx.lineTo(x, startY + totalHeight);
    ctx.stroke();

    // Filled portion (grows upward from bottom)
    if (stopsReached > 0) {
      const filledHeight = (stopsReached - 1) * gap;
      let partial = 0;
      if (stopsReached < TOTAL_STOPS) {
        const prevDist = stopPositions[stopsReached - 1];
        const nextDist = stopPositions[stopsReached];
        partial = Math.min(1, (carDistance - prevDist) / (nextDist - prevDist));
      }
      const progressHeight = filledHeight + (stopsReached < TOTAL_STOPS ? partial * gap : 0);
      const bottom = startY + totalHeight;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.beginPath();
      ctx.moveTo(x, bottom);
      ctx.lineTo(x, bottom - progressHeight);
      ctx.stroke();
    }

    // Dots (bottom to top: first stop at bottom, last at top)
    for (let i = 0; i < TOTAL_STOPS; i++) {
      const dy = startY + (TOTAL_STOPS - 1 - i) * gap;
      const col = STOP_COLORS[i];
      const reached = i < stopsReached;
      const isLast = i === TOTAL_STOPS - 1;

      ctx.beginPath();
      ctx.arc(x, dy, dotR, 0, Math.PI * 2);

      if (reached) {
        ctx.fillStyle = `rgba(${col.r}, ${col.g}, ${col.b}, 0.85)`;
        ctx.fill();
        ctx.globalAlpha = 0.2;
        const dg = ctx.createRadialGradient(x, dy, 0, x, dy, dotR * 2.5);
        dg.addColorStop(0, `rgba(${col.r}, ${col.g}, ${col.b}, 0.4)`);
        dg.addColorStop(1, `rgba(${col.r}, ${col.g}, ${col.b}, 0)`);
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(x, dy, dotR * 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.strokeStyle = `rgba(${col.r}, ${col.g}, ${col.b}, 0.3)`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Flag icon for last stop
      if (isLast) {
        ctx.fillStyle = reached ? `rgba(${col.r}, ${col.g}, ${col.b}, 0.8)` : `rgba(${col.r}, ${col.g}, ${col.b}, 0.25)`;
        ctx.fillRect(x + dotR + 2, dy - 4, 6, 4);
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + dotR + 2, dy - 4);
        ctx.lineTo(x + dotR + 2, dy + 3);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawRoad(w, time) {
    // Draw road surface
    ctx.save();
    ctx.strokeStyle = 'rgba(60, 65, 75, 0.8)';
    ctx.lineWidth = ROAD_WIDTH;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    roadPoints.forEach((pt, i) => {
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();

    // Road edges
    ctx.strokeStyle = 'rgba(100, 110, 120, 0.35)';
    ctx.lineWidth = ROAD_WIDTH + 4;
    ctx.beginPath();
    roadPoints.forEach((pt, i) => {
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();

    // Center dashes
    ctx.strokeStyle = 'rgba(180, 180, 160, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([12, 18]);
    ctx.beginPath();
    roadPoints.forEach((pt, i) => {
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else if (i % 2 === 0) ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Road glow where car has been (illuminated trail)
    const carPos = getPositionAtDistance(carDistance);
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = '#4dd0c4';
    ctx.lineWidth = ROAD_WIDTH - 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    let drawn = 0;
    for (let i = 0; i < roadPoints.length && drawn <= carDistance; i++) {
      if (i === 0) {
        ctx.moveTo(roadPoints[i].x, roadPoints[i].y);
      } else {
        const dx = roadPoints[i].x - roadPoints[i - 1].x;
        const dy = roadPoints[i].y - roadPoints[i - 1].y;
        drawn += Math.sqrt(dx * dx + dy * dy);
        ctx.lineTo(roadPoints[i].x, roadPoints[i].y);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawSceneryItems(time) {
    sceneryItems.forEach(item => {
      ctx.save();
      const g = item.glow;

      if (item.type === 'tree') {
        // Trunk
        const trunkColor = g > 0.05
          ? `rgba(${Math.round(40 + g * 60)}, ${Math.round(30 + g * 40)}, ${Math.round(15 + g * 20)}, ${0.3 + g * 0.5})`
          : 'rgba(15, 12, 8, 0.3)';
        ctx.fillStyle = trunkColor;
        ctx.fillRect(item.x - 2, item.y - item.size * 0.3, 4, item.size * 0.8);
        // Canopy
        const canopyColor = g > 0.05
          ? `rgba(${Math.round(20 + g * 50)}, ${Math.round(80 + g * 100)}, ${Math.round(40 + g * 60)}, ${0.3 + g * 0.6})`
          : 'rgba(8, 20, 10, 0.3)';
        ctx.fillStyle = canopyColor;
        ctx.beginPath();
        ctx.arc(item.x, item.y - item.size * 0.5, item.size * 0.7, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.type === 'house') {
        const houseColor = g > 0.05
          ? `rgba(${Math.round(60 + g * 140)}, ${Math.round(50 + g * 100)}, ${Math.round(30 + g * 70)}, ${0.3 + g * 0.55})`
          : 'rgba(15, 12, 10, 0.3)';
        ctx.fillStyle = houseColor;
        const hs = item.size;
        ctx.fillRect(item.x - hs * 0.5, item.y - hs * 0.5, hs, hs * 0.7);
        // Roof
        ctx.beginPath();
        ctx.moveTo(item.x - hs * 0.65, item.y - hs * 0.5);
        ctx.lineTo(item.x, item.y - hs);
        ctx.lineTo(item.x + hs * 0.65, item.y - hs * 0.5);
        ctx.closePath();
        ctx.fill();
        // Window glow
        if (g > 0.3) {
          ctx.fillStyle = `rgba(255, 220, 100, ${g * 0.5})`;
          ctx.fillRect(item.x - hs * 0.15, item.y - hs * 0.35, hs * 0.25, hs * 0.25);
        }
      } else if (item.type === 'rock') {
        const rockColor = g > 0.05
          ? `rgba(${Math.round(50 + g * 80)}, ${Math.round(48 + g * 70)}, ${Math.round(45 + g * 60)}, ${0.3 + g * 0.5})`
          : 'rgba(15, 14, 12, 0.3)';
        ctx.fillStyle = rockColor;
        ctx.beginPath();
        ctx.ellipse(item.x, item.y, item.size * 0.6, item.size * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.type === 'flower') {
        // Stem
        const stemColor = g > 0.05
          ? `rgba(40, ${Math.round(100 + g * 80)}, 50, ${0.3 + g * 0.4})`
          : 'rgba(10, 20, 12, 0.25)';
        ctx.strokeStyle = stemColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(item.x, item.y);
        ctx.lineTo(item.x, item.y - item.size);
        ctx.stroke();
        // Petals
        const petalColors = [
          [200, 80, 120],
          [220, 180, 60],
          [150, 80, 200],
          [80, 180, 220]
        ];
        const pc = petalColors[Math.floor(item.color * 4)];
        const flowerColor = g > 0.05
          ? `rgba(${Math.round(pc[0] * (0.3 + g * 0.7))}, ${Math.round(pc[1] * (0.3 + g * 0.7))}, ${Math.round(pc[2] * (0.3 + g * 0.7))}, ${0.3 + g * 0.6})`
          : `rgba(${Math.round(pc[0] * 0.12)}, ${Math.round(pc[1] * 0.12)}, ${Math.round(pc[2] * 0.12)}, 0.25)`;
        ctx.fillStyle = flowerColor;
        ctx.beginPath();
        ctx.arc(item.x, item.y - item.size, item.size * 0.35, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.type === 'bush') {
        const bushColor = g > 0.05
          ? `rgba(${Math.round(15 + g * 40)}, ${Math.round(60 + g * 90)}, ${Math.round(30 + g * 50)}, ${0.3 + g * 0.55})`
          : 'rgba(6, 15, 8, 0.3)';
        ctx.fillStyle = bushColor;
        ctx.beginPath();
        ctx.ellipse(item.x, item.y, item.size * 0.8, item.size * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glow aura for illuminated items
      if (g > 0.2) {
        ctx.globalAlpha = g * 0.1;
        const auraR = item.size * 2;
        const ag = ctx.createRadialGradient(item.x, item.y - item.size * 0.3, 0, item.x, item.y - item.size * 0.3, auraR);
        ag.addColorStop(0, 'rgba(77, 208, 196, 0.3)');
        ag.addColorStop(1, 'rgba(77, 208, 196, 0)');
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(item.x, item.y - item.size * 0.3, auraR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    });
  }

  function drawStops() {
    stopPositions.forEach((dist, i) => {
      const pos = getPositionAtDistance(dist);
      ctx.save();
      const reached = i < stopsReached;
      const col = STOP_COLORS[i];
      const isLast = i === TOTAL_STOPS - 1;

      if (isLast) {
        // Finish line: checkered pattern crossing the road perpendicularly
        const nextPt = getPositionAtDistance(dist + 5);
        const roadAngle = Math.atan2(nextPt.y - pos.y, nextPt.x - pos.x);
        // Perpendicular to road direction
        const perpAngle = roadAngle + Math.PI / 2;
        ctx.translate(pos.x, pos.y);
        ctx.rotate(perpAngle);
        const squares = 8;
        const sqSize = ROAD_WIDTH / squares;
        for (let row = 0; row < 2; row++) {
          for (let sq = 0; sq < squares; sq++) {
            const isWhite = (row + sq) % 2 === 0;
            if (reached) {
              ctx.fillStyle = isWhite ? `rgba(255, 255, 255, 0.7)` : `rgba(${col.r}, ${col.g}, ${col.b}, 0.7)`;
            } else {
              ctx.fillStyle = isWhite ? 'rgba(255, 255, 255, 0.12)' : 'rgba(80, 80, 80, 0.12)';
            }
            ctx.fillRect(-ROAD_WIDTH / 2 + sq * sqSize, -sqSize + row * sqSize, sqSize, sqSize);
          }
        }
        // Glow
        if (reached) {
          ctx.globalAlpha = 0.25;
          const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
          sg.addColorStop(0, `rgba(${col.r}, ${col.g}, ${col.b}, 0.5)`);
          sg.addColorStop(1, `rgba(${col.r}, ${col.g}, ${col.b}, 0)`);
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(0, 0, 30, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Colored circle marker
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 8, 0, Math.PI * 2);
        if (reached) {
          ctx.fillStyle = `rgba(${col.r}, ${col.g}, ${col.b}, 0.75)`;
          ctx.fill();
          // Glow
          ctx.globalAlpha = 0.25;
          const sg = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, 25);
          sg.addColorStop(0, `rgba(${col.r}, ${col.g}, ${col.b}, 0.5)`);
          sg.addColorStop(1, `rgba(${col.r}, ${col.g}, ${col.b}, 0)`);
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 25, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = `rgba(${col.r}, ${col.g}, ${col.b}, 0.25)`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
      ctx.restore();
    });
  }

  function drawCar(time) {
    const carPos = getPositionAtDistance(carDistance);
    const cx = carPos.x;
    const cy = carPos.y;
    const angle = carPos.angle;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle - Math.PI / 2); // car points "forward" along road

    // Car body
    const carW = 10;
    const carH = 18;

    // Headlight glow
    ctx.globalAlpha = 0.15 + mouthOpenness * 0.15;
    const hlGrad = ctx.createRadialGradient(0, -carH, 0, 0, -carH, 50);
    hlGrad.addColorStop(0, 'rgba(255, 240, 180, 0.4)');
    hlGrad.addColorStop(1, 'rgba(255, 240, 180, 0)');
    ctx.fillStyle = hlGrad;
    ctx.beginPath();
    ctx.arc(0, -carH, 50, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;

    // Car shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath();
    ctx.ellipse(2, 2, carW + 2, carH + 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Car body
    ctx.fillStyle = '#4dd0c4';
    ctx.beginPath();
    ctx.roundRect(-carW, -carH, carW * 2, carH * 2, 4);
    ctx.fill();

    // Windshield
    ctx.fillStyle = 'rgba(180, 230, 240, 0.5)';
    ctx.beginPath();
    ctx.roundRect(-carW * 0.65, -carH * 0.5, carW * 1.3, carH * 0.45, 2);
    ctx.fill();

    // Headlights
    ctx.fillStyle = 'rgba(255, 240, 180, 0.8)';
    ctx.beginPath();
    ctx.arc(-carW * 0.55, -carH + 2, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(carW * 0.55, -carH + 2, 2, 0, Math.PI * 2);
    ctx.fill();

    // Taillights
    ctx.fillStyle = 'rgba(220, 50, 50, 0.5)';
    ctx.beginPath();
    ctx.arc(-carW * 0.55, carH - 2, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(carW * 0.55, carH - 2, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  return {
    init,
    start,
    stop,
    setCalmScore,
    setMouthOpenness,
    getSurfaceCount: () => stopsReached
  };
})();

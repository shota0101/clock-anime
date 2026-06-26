(function () {
  'use strict';

  /* ═══════════════════════════════════════════════
     SVG / geometry constants
  ═══════════════════════════════════════════════ */
  const SVG_NS      = 'http://www.w3.org/2000/svg';
  const CX = 200, CY = 200;
  const MINUTE_LEN  = 138;   // center → pointed tip
  const HOUR_LEN    = 94;
  const TAIL_MIN    = 28;    // extension behind the pivot
  const TAIL_HOUR   = 24;
  const HALF_W_MIN  = 5;     // half-width of minute hand at widest point
  const HALF_W_HOUR = 7;     // half-width of hour hand at widest point
  const BLUE = '#2563eb';
  const RED  = '#dc2626';
  const MNUM_COLOR        = '#b8cce4';  // default minute-number fill
  const HNUM_COLOR        = '#1e293b';  // default hour-number fill
  const MNUM_SIZE         = '7';        // default minute-number font size
  const MNUM_SIZE_ACTIVE  = '15';       // highlighted minute-number font size
  const HNUM_SIZE         = '22';       // default hour-number font size
  const HNUM_SIZE_ACTIVE  = '29';       // highlighted hour-number font size

  /* ═══════════════════════════════════════════════
     Parse URL parameters
  ═══════════════════════════════════════════════ */
  const qs      = new URLSearchParams(location.search);
  const nowDate = new Date();

  function qInt(key, fallback)   { const v = parseInt(qs.get(key));   return isNaN(v) ? fallback : v; }
  function qFloat(key, fallback) { const v = parseFloat(qs.get(key)); return isNaN(v) || v <= 0 ? fallback : v; }

  let startH = qs.has('sh') ? qInt('sh', nowDate.getHours())   : nowDate.getHours();
  let startM = qs.has('sm') ? qInt('sm', nowDate.getMinutes()) : nowDate.getMinutes();
  let speed  = qFloat('speed', 60);

  let endH, endM;
  if (qs.has('min')) {
    const t = startH * 60 + startM + qInt('min', 40);
    endH = Math.floor(t / 60) % 24;
    endM = t % 60;
  } else if (qs.has('eh') && qs.has('em')) {
    endH = qInt('eh', 0);
    endM = qInt('em', 0);
  } else {
    const t = startH * 60 + startM + 40;
    endH = Math.floor(t / 60) % 24;
    endM = t % 60;
  }

  let startMins = startH * 60 + startM;
  let endMins   = endH * 60 + endM;
  if (endMins <= startMins) endMins += 24 * 60;  // next-day wrap

  /* ═══════════════════════════════════════════════
     Web Audio API — alarm
  ═══════════════════════════════════════════════ */
  let audioCtx = null;

  function initAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } else if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function playAlarm() {
    if (!audioCtx) return;
    const freqs = [880, 1108, 1320, 1108, 880];
    freqs.forEach(function (freq, i) {
      const osc  = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = audioCtx.currentTime + i * 0.22;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.32, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.start(t);
      osc.stop(t + 0.2);
    });
    // Flash overlay
    const overlay = document.getElementById('alarm-overlay');
    overlay.style.display = 'block';
    setTimeout(function () { overlay.style.display = 'none'; }, 2800);
  }

  /* ═══════════════════════════════════════════════
     SVG helpers
  ═══════════════════════════════════════════════ */
  function mk(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) Object.entries(attrs).forEach(function ([k, v]) { el.setAttribute(k, v); });
    return el;
  }

  /** Point at distance r from center along angleDeg (0 = 12 o'clock, clockwise). */
  function pt(angleDeg, r) {
    const rad = angleDeg * Math.PI / 180;
    return { x: CX + r * Math.sin(rad), y: CY - r * Math.cos(rad) };
  }

  /* ═══════════════════════════════════════════════
     Build static clock face (once)
  ═══════════════════════════════════════════════ */
  function buildFace() {
    const g = document.getElementById('clock-face');
    g.innerHTML = '';

    // 60 minute tick marks
    for (let i = 0; i < 60; i++) {
      const isHour = (i % 5 === 0);
      const inner  = pt(i * 6, isHour ? 162 : 168);
      const outer  = pt(i * 6, 176);
      g.appendChild(mk('line', {
        x1: inner.x, y1: inner.y,
        x2: outer.x, y2: outer.y,
        stroke: isHour ? '#334155' : '#cbd5e1',
        'stroke-width': isHour ? 3 : 1.5,
        'stroke-linecap': 'round'
      }));
    }

    // Minute numbers 0–59 (outer ring — highlighted when minute hand points to them)
    for (let i = 0; i < 60; i++) {
      const p = pt(i * 6, 152);
      const txt = mk('text', {
        id: 'mnum-' + i,
        x: p.x, y: p.y,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        'font-size': MNUM_SIZE,
        'font-weight': 'normal',
        'font-family': 'Arial, sans-serif',
        fill: MNUM_COLOR
      });
      txt.textContent = i;
      g.appendChild(txt);
    }

    // Hour numbers 1–12 (inner ring — highlighted when hour hand points to them)
    for (let h = 1; h <= 12; h++) {
      const p = pt(h * 30, 120);
      const txt = mk('text', {
        id: 'hnum-' + h,
        x: p.x, y: p.y,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        'font-size': HNUM_SIZE,
        'font-weight': '700',
        'font-family': 'Arial, Helvetica, sans-serif',
        fill: HNUM_COLOR
      });
      txt.textContent = h;
      g.appendChild(txt);
    }
  }

  /* ═══════════════════════════════════════════════
     Draw a single hand (called each animation frame)
  ═══════════════════════════════════════════════ */
  /**
   * Update the points of a pre-existing clock hand polygon.
   * Shape: sharp tip → wide shoulders near pivot → pointed tail.
   */
  function drawHand(el, angleDeg, tipLen, tailLen, halfWidth) {
    const rad  = angleDeg * Math.PI / 180;
    const sinA = Math.sin(rad);
    const cosA = Math.cos(rad);

    // Key axis points
    const tipX  = CX + tipLen  * sinA;
    const tipY  = CY - tipLen  * cosA;
    const tailX = CX - tailLen * sinA;
    const tailY = CY + tailLen * cosA;

    // Widest point: 8 units toward the tail from the pivot
    const wideX = CX - 8 * sinA;
    const wideY = CY + 8 * cosA;

    // Perpendicular offset — rotate hand direction (sinA, -cosA) by 90° → (cosA, sinA)
    const px = halfWidth * cosA;
    const py = halfWidth * sinA;

    el.setAttribute('points', [
      tipX               + ',' + tipY,
      (wideX + px) + ',' + (wideY + py),
      tailX              + ',' + tailY,
      (wideX - px) + ',' + (wideY - py),
    ].join(' '));
  }

  let hourHandEl   = null;
  let minuteHandEl = null;

  function buildHands() {
    const g = document.getElementById('clock-hands');
    hourHandEl   = mk('polygon', { fill: RED,  'stroke-linejoin': 'round' });
    minuteHandEl = mk('polygon', { fill: BLUE, 'stroke-linejoin': 'round' });
    g.appendChild(hourHandEl);
    g.appendChild(minuteHandEl);
  }

  /* ═══════════════════════════════════════════════
     Render hands for a given total-minutes value
  ═══════════════════════════════════════════════ */
  function renderHands(totalMins) {
    const minutesPart = totalMins % 60;
    const hoursPart   = (totalMins / 60) % 12;
    const mAngle = minutesPart * 6;   // 1 min = 6°
    const hAngle = hoursPart * 30;    // 1 hr  = 30° (continuous)

    // Hour hand first (renders behind minute hand)
    drawHand(hourHandEl,   hAngle, HOUR_LEN,   TAIL_HOUR, HALF_W_HOUR);
    // Minute hand on top
    drawHand(minuteHandEl, mAngle, MINUTE_LEN, TAIL_MIN,  HALF_W_MIN);

    // Highlight the clock-face number each hand is pointing to
    updateHighlights(totalMins);
  }

  /* ═══════════════════════════════════════════════
     Highlight clock-face numbers
  ═══════════════════════════════════════════════ */
  let prevHighlightMin  = -1;
  let prevHighlightHour = -1;

  function updateHighlights(totalMins) {
    const minutesPart = totalMins % 60;
    const curMin  = Math.round(minutesPart) % 60;
    const curHour = Math.floor(totalMins / 60) % 12 || 12;

    if (curMin !== prevHighlightMin) {
      const prev = document.getElementById('mnum-' + prevHighlightMin);
      if (prev) {
        prev.setAttribute('font-size', MNUM_SIZE);
        prev.setAttribute('fill', MNUM_COLOR);
        prev.setAttribute('font-weight', 'normal');
      }
      const cur = document.getElementById('mnum-' + curMin);
      if (cur) {
        cur.setAttribute('font-size', MNUM_SIZE_ACTIVE);
        cur.setAttribute('fill', BLUE);
        cur.setAttribute('font-weight', 'bold');
      }
      prevHighlightMin = curMin;
    }

    if (curHour !== prevHighlightHour) {
      const prev = document.getElementById('hnum-' + prevHighlightHour);
      if (prev) {
        prev.setAttribute('font-size', HNUM_SIZE);
        prev.setAttribute('fill', HNUM_COLOR);
      }
      const cur = document.getElementById('hnum-' + curHour);
      if (cur) {
        cur.setAttribute('font-size', HNUM_SIZE_ACTIVE);
        cur.setAttribute('fill', RED);
      }
      prevHighlightHour = curHour;
    }
  }

  function resetHighlights() {
    const oldMin = document.getElementById('mnum-' + prevHighlightMin);
    if (oldMin) {
      oldMin.setAttribute('font-size', MNUM_SIZE);
      oldMin.setAttribute('fill', MNUM_COLOR);
      oldMin.setAttribute('font-weight', 'normal');
    }
    const oldHour = document.getElementById('hnum-' + prevHighlightHour);
    if (oldHour) {
      oldHour.setAttribute('font-size', HNUM_SIZE);
      oldHour.setAttribute('fill', HNUM_COLOR);
    }
    prevHighlightMin  = -1;
    prevHighlightHour = -1;
  }

  /* ═══════════════════════════════════════════════
     Time formatting
  ═══════════════════════════════════════════════ */
  function fmt(totalMins) {
    const safe = ((Math.round(totalMins) % (24 * 60)) + 24 * 60) % (24 * 60);
    const h = Math.floor(safe / 60);
    const m = safe % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  }

  /* ═══════════════════════════════════════════════
     Animation loop
  ═══════════════════════════════════════════════ */
  let currentMins   = startMins;
  let lastTimestamp = null;
  let rafId         = null;
  let alarmFired    = false;

  function updateDisplay(totalMins) {
    document.getElementById('now-display').textContent = fmt(totalMins);
  }

  function startAnim() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    currentMins   = startMins;
    lastTimestamp = null;
    alarmFired    = false;
    resetHighlights();

    document.getElementById('start-display').textContent = 'start : ' + fmt(startMins);
    document.getElementById('end-display').textContent   = 'end : '   + fmt(endMins);
    updateDisplay(startMins);
    renderHands(startMins);

    function frame(ts) {
      if (lastTimestamp === null) lastTimestamp = ts;
      const delta = (ts - lastTimestamp) / 1000;  // real seconds elapsed
      lastTimestamp = ts;

      currentMins += delta / speed;

      if (currentMins >= endMins) {
        currentMins = endMins;
        renderHands(currentMins);
        updateDisplay(currentMins);
        if (!alarmFired) {
          alarmFired = true;
          playAlarm();
        }
        rafId = null;
        return;
      }

      renderHands(currentMins);
      updateDisplay(currentMins);
      rafId = requestAnimationFrame(frame);
    }

    rafId = requestAnimationFrame(frame);
  }

  /* ═══════════════════════════════════════════════
     Time editing helpers
  ═══════════════════════════════════════════════ */
  function openTimeEditor(displayEl, inputEl, currentMins, onCommit) {
    const safe = ((Math.round(currentMins) % (24 * 60)) + 24 * 60) % (24 * 60);
    const h = Math.floor(safe / 60);
    const m = safe % 60;
    inputEl.value = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');

    displayEl.style.display = 'none';
    inputEl.style.display = 'block';
    inputEl.focus();

    let committed = false;

    function commit() {
      if (committed) return;
      committed = true;
      const v = inputEl.value;
      if (v) {
        const parts = v.split(':');
        onCommit(parseInt(parts[0]) * 60 + parseInt(parts[1]));
      }
      cleanup();
    }

    function cancel() {
      committed = true;
      cleanup();
    }

    function cleanup() {
      inputEl.style.display = 'none';
      displayEl.style.display = '';
      inputEl.removeEventListener('change',  commit);
      inputEl.removeEventListener('blur',    commit);
      inputEl.removeEventListener('keydown', onKey);
    }

    function onKey(e) {
      if (e.key === 'Enter')  { e.preventDefault(); commit(); }
      if (e.key === 'Escape') { e.preventDefault(); cancel(); }
    }

    inputEl.addEventListener('change',  commit);  // モバイル: ピッカー確定時
    inputEl.addEventListener('blur',    commit);  // デスクトップ: フォーカス離脱時
    inputEl.addEventListener('keydown', onKey);
  }

  /* ═══════════════════════════════════════════════
     Event handlers
  ═══════════════════════════════════════════════ */
  // Tap / click on clock → restart animation
  const clockEl = document.getElementById('clock');
  clockEl.addEventListener('click', function () {
    initAudio();
    startAnim();
  });
  clockEl.addEventListener('touchstart', function (e) {
    e.preventDefault();   // prevent ghost click
    initAudio();
    startAnim();
  }, { passive: false });

  // Tap start display → edit start time
  document.getElementById('start-display').addEventListener('click', function () {
    openTimeEditor(this, document.getElementById('start-input'), startMins, function (result) {
      startMins = result;
      endMins = endMins % (24 * 60);  // 累積された翌日オフセットをリセット
      if (endMins <= startMins) endMins += 24 * 60;
      startAnim();
    });
  });

  // Tap end display → edit end time
  document.getElementById('end-display').addEventListener('click', function () {
    openTimeEditor(this, document.getElementById('end-input'), endMins, function (result) {
      endMins = result;
      if (endMins <= startMins) endMins += 24 * 60;
      startAnim();
    });
  });

  // Settings form — Apply button
  document.getElementById('apply-btn').addEventListener('click', function () {
    const newSpeed = parseFloat(document.getElementById('form-speed').value);
    if (isNaN(newSpeed) || newSpeed <= 0) {
      alert('速度は 0 より大きい数値を入力してください。');
      return;
    }
    speed = newSpeed;

    const minVal = parseInt(document.getElementById('form-min').value);
    if (!isNaN(minVal) && minVal > 0) {
      endMins = startMins + minVal;
    }

    initAudio();
    startAnim();
  });

  // Start overlay — requires one tap on clock.html to init Audio and begin animation
  document.getElementById('start-overlay').addEventListener('pointerdown', function (e) {
    e.preventDefault();
    initAudio();
    this.classList.add('hidden');
    startAnim();
  }, { once: true });

  /* ═══════════════════════════════════════════════
     Initialise
  ═══════════════════════════════════════════════ */
  // Pre-fill settings form with current values
  document.getElementById('form-speed').value = speed;

  buildFace();
  buildHands();
  // Don't auto-start: wait for user tap on start-overlay to init AudioContext

})();

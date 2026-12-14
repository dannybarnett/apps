/* Museum Line sound effects and confetti. Everything is synthesised with the Web Audio
   API, so there are no audio files. window.Sfx plays sounds; window.Fx draws confetti. */
(function (root) {
  'use strict';

  var ctx = null, master = null, noiseBuf = null;
  var muted = false;
  try { muted = root.localStorage.getItem('museumLine.muted') === '1'; } catch (e) { /* ignore */ }

  function ensure() {
    if (muted) return null;
    try {
      if (!ctx) {
        var AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
        var len = Math.floor(ctx.sampleRate * 0.5);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state !== 'running') ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }

  /* Browsers put the audio engine to sleep until the page is touched, and again after the
     page has been in the background. Waking it takes a moment, which is heard as a lag on
     the next sound. So wake it on every touch or key press, before a sound is needed. */
  function wake() { ensure(); }
  ['pointerdown', 'touchend', 'keydown'].forEach(function (type) {
    try { root.document.addEventListener(type, wake, { capture: true, passive: true }); } catch (e) { /* ignore */ }
  });

  /* Run `play` now if the audio engine is awake; otherwise as soon as it is, so a sound asked
     for while it is waking is not scheduled in the past and bunched up with the next one. */
  function whenReady(c, play) {
    if (c.state === 'running') { play(); return; }
    try { c.resume().then(function () { if (c.state === 'running') play(); }, function () {}); } catch (e) { /* ignore */ }
  }

  // One enveloped oscillator note.
  function tone(freq, at, dur, type, vol, slideTo) {
    var c = ensure(); if (!c) return;
    whenReady(c, function () { try {
      var t = c.currentTime + (at || 0);
      var o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) { /* ignore */ } });
  }

  // A short burst of filtered noise (clicks, rattles, whooshes).
  function noise(at, dur, freq, vol, q) {
    var c = ensure(); if (!c) return;
    whenReady(c, function () { try {
      var t = c.currentTime + (at || 0);
      var s = c.createBufferSource(); s.buffer = noiseBuf;
      var f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 1800; f.Q.value = q || 1.2;
      var g = c.createGain();
      g.gain.setValueAtTime(vol || 0.25, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(master);
      s.start(t, Math.random() * 0.3, dur + 0.02);
    } catch (e) { /* ignore */ } });
  }

  var Sfx = {
    isMuted: function () { return muted; },
    setMuted: function (flag) {
      muted = !!flag;
      try { root.localStorage.setItem('museumLine.muted', muted ? '1' : '0'); } catch (e) { /* ignore */ }
      if (!muted) { ensure(); Sfx.click(); }
    },
    click: function () { tone(660, 0, 0.06, 'triangle', 0.12); },
    // Die rattling in a cup, then a knock as it lands.
    // One rattle of the die, and the thud when it lands. The die animation plays these itself,
    // tick by tick, so the sound always matches what is on screen.
    tick: function () { noise(0, 0.05, 1400 + Math.random() * 1600, 0.22, 2.5); },
    land: function () { noise(0, 0.09, 500, 0.4, 1); tone(180, 0, 0.12, 'sine', 0.3, 90); },
    roll: function () {
      for (var i = 0; i < 9; i++) noise(i * 0.08, 0.05, 1400 + Math.random() * 1600, 0.22, 2.5);
      noise(0.74, 0.09, 500, 0.4, 1);
      tone(180, 0.74, 0.12, 'sine', 0.3, 90);
    },
    // One stop along the line: a soft two tone blip, rising a little with each hop.
    hop: function (i) {
      var f = 392 * Math.pow(1.06, Math.min(i || 0, 8));
      tone(f, 0, 0.09, 'square', 0.07);
      noise(0, 0.05, 3000, 0.06, 1);
    },
    // Subway door chime: arriving at a museum with treasures.
    arrive: function () {
      tone(659.25, 0, 0.32, 'sine', 0.22);
      tone(523.25, 0.2, 0.5, 'sine', 0.22);
    },
    // Arriving somewhere with nothing to collect.
    empty: function () { tone(220, 0, 0.18, 'triangle', 0.16, 150); },
    select: function (n) { tone(523.25 * Math.pow(1.122, n || 0), 0, 0.12, 'triangle', 0.18); tone(1046.5 * Math.pow(1.122, n || 0), 0.03, 0.1, 'sine', 0.08); },
    deselect: function () { tone(330, 0, 0.1, 'triangle', 0.12, 250); },
    full: function () { tone(160, 0, 0.12, 'square', 0.07); },
    // A sparkle for each treasure card as it turns over.
    reveal: function (i) {
      var base = [523.25, 587.33, 659.25, 783.99, 880, 1046.5][Math.min(i || 0, 5)];
      tone(base, 0, 0.22, 'triangle', 0.16);
      tone(base * 2, 0.06, 0.3, 'sine', 0.1);
      tone(base * 3, 0.12, 0.35, 'sine', 0.05);
      noise(0, 0.12, 6000, 0.05, 0.8);
    },
    // Short rising flourish when treasures are banked.
    collect: function () {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, i * 0.07, 0.25, 'triangle', 0.15); });
    },
    turn: function () { tone(440, 0, 0.08, 'sine', 0.1); tone(554.37, 0.07, 0.12, 'sine', 0.1); },
    win: function () {
      var seq = [[523.25, 0], [523.25, 0.14], [523.25, 0.28], [698.46, 0.42], [659.25, 0.7], [698.46, 0.84], [783.99, 0.98], [1046.5, 1.2]];
      seq.forEach(function (n) { tone(n[0], n[1], n[0] > 1000 ? 0.9 : 0.24, 'triangle', 0.2); tone(n[0] / 2, n[1], 0.24, 'sine', 0.12); });
      for (var i = 0; i < 6; i++) noise(1.2 + i * 0.09, 0.12, 5000 + i * 500, 0.06, 0.7);
    }
  };

  /* ------------------------------------------------------------- confetti */

  var LINE_COLORS = ['#EE352E', '#00933C', '#0039A6', '#FF6319', '#B933AD', '#FCCC0A', '#A7A9AC'];
  var canvas = null, parts = [], raf = 0;

  function reduced() {
    try { return root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  function tick() {
    var g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    parts = parts.filter(function (p) { return p.life > 0 && p.y < canvas.height + 40; });
    parts.forEach(function (p) {
      p.vy += 0.22; p.vx *= 0.992; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life -= 1;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r);
      g.globalAlpha = Math.min(1, p.life / 30);
      g.fillStyle = p.c;
      if (p.round) { g.beginPath(); g.arc(0, 0, p.s / 2, 0, 6.283); g.fill(); }
      else g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      g.restore();
    });
    if (parts.length) raf = root.requestAnimationFrame(tick);
    else { raf = 0; if (canvas.parentNode) canvas.parentNode.removeChild(canvas); }
  }

  var Fx = {
    // amount: number of pieces. origin: {x, y} in viewport fractions (default top middle).
    confetti: function (amount, origin, colors) {
      if (reduced() || !root.document) return;
      try {
        if (!canvas) {
          canvas = root.document.createElement('canvas');
          canvas.className = 'fx-canvas';
          canvas.setAttribute('aria-hidden', 'true');
        }
        canvas.width = root.innerWidth; canvas.height = root.innerHeight;
        if (!canvas.parentNode) root.document.body.appendChild(canvas);
        var ox = (origin && origin.x != null ? origin.x : 0.5) * canvas.width;
        var oy = (origin && origin.y != null ? origin.y : 0.3) * canvas.height;
        var pal = colors && colors.length ? colors : LINE_COLORS;
        for (var i = 0; i < (amount || 80); i++) {
          var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = 4 + Math.random() * 9;
          parts.push({ x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
            s: 7 + Math.random() * 8, c: pal[i % pal.length], round: Math.random() < 0.35, life: 110 + Math.random() * 60 });
        }
        if (!raf) raf = root.requestAnimationFrame(tick);
      } catch (e) { /* ignore */ }
    }
  };

  root.Sfx = Sfx;
  root.Fx = Fx;
})(typeof window !== 'undefined' ? window : this);

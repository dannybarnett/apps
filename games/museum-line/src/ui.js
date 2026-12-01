/* Museum Line: ui.js
   Everything around the board. Talks to window.Engine and window.MapView
   exactly as described in CONTRACT.md. No persistence the game depends on. */
(function () {
  'use strict';

  var COLORS = [
    { hex: '#EE352E', name: 'Red' },
    { hex: '#0039A6', name: 'Blue' },
    { hex: '#00933C', name: 'Green' },
    { hex: '#FF6319', name: 'Orange' },
    { hex: '#B933AD', name: 'Purple' },
    { hex: '#996633', name: 'Brown' }
  ];
  var MIN_PLAYERS = 2, MAX_PLAYERS = 6, MIN_ROUNDS = 5, MAX_ROUNDS = 60;
  var STORE_KEY = 'museumLine.players';

  var DATA = null;
  var Engine = null;
  var state = null;        // the Engine state for the game in progress
  var busy = false;        // true while a die or token animation is running
  var picking = false;     // true while the map is offering destinations
  var museumHooked = false;
  var toastTimer = null;
  var activeModal = null;

  var museumByCode = {}, museumByStation = {}, stationById = {};

  var setup = { count: 2, rounds: 30, players: [] };

  var el = {};
  var collectCtx = null;
  var lastCounts = {};

  /* ------------------------------------------------------------------ helpers */

  function $(id) { return document.getElementById(id); }
  function sfx(name, arg) { try { if (window.Sfx && window.Sfx[name]) window.Sfx[name](arg); } catch (e) { /* ignore */ } }
  function confetti(n, origin, colors) { try { if (window.Fx) window.Fx.confetti(n, origin, colors); } catch (e) { /* ignore */ } }

  function h(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k === 'style') Object.keys(v).forEach(function (p) {
          if (p.indexOf('--') === 0) node.style.setProperty(p, v[p]); else node.style[p] = v[p];
        });
        else if (k.indexOf('on') === 0 && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v === true ? '' : String(v));
      });
    }
    for (var i = 2; i < arguments.length; i++) append(node, arguments[i]);
    return node;
  }

  function append(node, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) { child.forEach(function (c) { append(node, c); }); return; }
    node.appendChild(typeof child === 'string' || typeof child === 'number'
      ? document.createTextNode(String(child)) : child);
  }

  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  function reducedMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    catch (e) { return false; }
  }

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  function listNames(names) {
    if (names.length <= 1) return names.join('');
    if (names.length === 2) return names[0] + ' and ' + names[1];
    return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  }

  function initial(name) {
    var s = String(name || '').trim();
    return s ? s.charAt(0).toUpperCase() : '?';
  }

  function bullet(player, sizeClass) {
    return h('span', {
      class: 'bullet' + (sizeClass ? ' ' + sizeClass : ''),
      'aria-hidden': 'true',
      style: { background: player.color },
      text: initial(player.name)
    });
  }

  function stationName(id) { return stationById[id] ? stationById[id].name : String(id); }

  /* A treasure's museum field should be a code; accept a museum name as well. */
  function findMuseum(key) {
    if (museumByCode[key]) return museumByCode[key];
    for (var c in museumByCode) if (museumByCode[c].name === key) return museumByCode[c];
    return null;
  }

  function current() { return state.players[state.current]; }

  function playerById(id) {
    for (var i = 0; i < state.players.length; i++) if (state.players[i].id === id) return state.players[i];
    return null;
  }

  function stockCount(code) {
    var s = state && state.stock ? state.stock[code] : null;
    return Array.isArray(s) ? s.length : 0;
  }

  function stockCounts() {
    var out = {};
    DATA.museums.forEach(function (m) { out[m.code] = stockCount(m.code); });
    return out;
  }

  function totalStock() {
    return DATA.museums.reduce(function (sum, m) { return sum + stockCount(m.code); }, 0);
  }

  function announce(text) {
    if (!el.live) return;
    el.live.textContent = '';
    setTimeout(function () { el.live.textContent = text; }, 40);
  }

  /* Call into the board without letting a board problem stop the game. */
  function board(method) {
    var mv = window.MapView;
    if (!mv || typeof mv[method] !== 'function') return undefined;
    try { return mv[method].apply(mv, Array.prototype.slice.call(arguments, 1)); }
    catch (e) { if (window.console) console.error('MapView.' + method, e); return undefined; }
  }

  function syncBoard() {
    board('setPlayers', state.players.map(function (p) {
      return { id: p.id, name: p.name, color: p.color, station: p.station };
    }));
    board('setStock', stockCounts());
    if (state.phase !== 'over') board('setActive', current().id);
  }

  /* -------------------------------------------------------------------- toast */

  function toast(text) {
    clearTimeout(toastTimer);
    el.toast.textContent = text;
    el.toast.hidden = false;
    toastTimer = setTimeout(function () { el.toast.hidden = true; }, 4200);
  }

  /* ------------------------------------------------------------------- dialogs */

  function focusables(root) {
    return Array.prototype.filter.call(
      root.querySelectorAll('button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])'),
      function (n) { return !n.disabled && n.offsetParent !== null; });
  }

  /* opts: { title, eyebrow, body, actions, size, drawer, onClose, focus }
     Returns { close }. Escape, the close button and the backdrop all close it. */
  function openModal(opts) {
    if (activeModal) activeModal.close(true);

    var returnFocus = document.activeElement;
    var titleId = 'modal-title-' + Date.now();
    var closed = false;

    var closeBtn = h('button', { type: 'button', class: 'modal-close', 'aria-label': 'Close' });
    var head = h('div', { class: 'modal-head' },
      h('div', { class: 'modal-headtext' },
        opts.eyebrow ? h('p', { class: 'eyebrow', text: opts.eyebrow }) : null,
        h('h2', { id: titleId, text: opts.title })),
      closeBtn);
    var body = h('div', { class: 'modal-body', tabindex: '-1' }, opts.body);
    var foot = opts.actions && opts.actions.length ? h('div', { class: 'modal-foot' }, opts.actions) : null;
    var dialog = h('div', {
      class: 'modal' + (opts.size ? ' modal-' + opts.size : ''),
      role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId
    }, head, body, foot);
    var backdrop = h('div', { class: 'modal-backdrop' + (opts.drawer ? ' is-drawer' : '') }, dialog);

    function close(silent) {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey, true);
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
      if (activeModal === api) activeModal = null;
      if (!activeModal) el.app.inert = false;
      if (silent !== true) {
        if (returnFocus && document.contains(returnFocus) && typeof returnFocus.focus === 'function') {
          try { returnFocus.focus(); } catch (e) { /* ignore */ }
        }
        if (typeof opts.onClose === 'function') opts.onClose();
      }
    }

    function onKey(e) {
      if (e.key === 'Escape' || e.key === 'Esc') {
        e.preventDefault(); e.stopPropagation();
        close();
        return;
      }
      if (e.key !== 'Tab') return;
      var items = focusables(dialog);
      if (!items.length) { e.preventDefault(); return; }
      var first = items[0], last = items[items.length - 1];
      var inside = dialog.contains(document.activeElement);
      if (e.shiftKey && (!inside || document.activeElement === first)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (!inside || document.activeElement === last)) { e.preventDefault(); first.focus(); }
    }

    closeBtn.addEventListener('click', function () { close(); });
    backdrop.addEventListener('mousedown', function (e) { if (e.target === backdrop) close(); });
    document.addEventListener('keydown', onKey, true);

    var api = { close: close, dialog: dialog };
    activeModal = api;
    el.app.inert = true;
    el.modalRoot.appendChild(backdrop);

    var target = opts.focus || (foot ? foot.querySelector('.btn-accent, .btn-primary, .btn') : null) || closeBtn;
    try { target.focus(); } catch (e) { /* ignore */ }
    return api;
  }

  /* -------------------------------------------------------------------- setup */

  function defaultName(i) { return 'Player ' + (i + 1); }

  function initSetup() {
    var rounds = parseInt(DATA.rules && DATA.rules.rounds, 10);
    setup.rounds = clampRounds(isNaN(rounds) ? 30 : rounds);
    setup.players = COLORS.map(function (c, i) { return { name: defaultName(i), color: c.hex }; });

    // Optional: remember names and colors. Nothing depends on this.
    try {
      var saved = JSON.parse(window.localStorage.getItem(STORE_KEY) || 'null');
      if (saved && Array.isArray(saved.players)) {
        var used = {};
        saved.players.slice(0, MAX_PLAYERS).forEach(function (p, i) {
          if (p && typeof p.name === 'string' && p.name.trim()) setup.players[i].name = p.name.slice(0, 16);
        });
        var colors = saved.players.map(function (p) { return p && p.color; });
        var valid = colors.length === MAX_PLAYERS && colors.every(function (c) {
          var ok = COLORS.some(function (k) { return k.hex === c; }) && !used[c];
          used[c] = true;
          return ok;
        });
        if (valid) colors.forEach(function (c, i) { setup.players[i].color = c; });
        if (saved.count >= MIN_PLAYERS && saved.count <= MAX_PLAYERS) setup.count = saved.count | 0;
      }
    } catch (e) { /* storage is optional */ }
  }

  function saveSetup() {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify({
        count: setup.count,
        players: setup.players.map(function (p) { return { name: p.name, color: p.color }; })
      }));
    } catch (e) { /* storage is optional */ }
  }

  function clampRounds(n) { return Math.max(MIN_ROUNDS, Math.min(MAX_ROUNDS, n)); }

  function renderCountPicker() {
    clear(el.countPicker);
    for (var n = MIN_PLAYERS; n <= MAX_PLAYERS; n++) {
      (function (n) {
        el.countPicker.appendChild(h('button', {
          type: 'button', class: 'count-btn',
          'aria-pressed': String(setup.count === n),
          'aria-label': n + ' players',
          text: String(n),
          onclick: function () {
            setup.count = n;
            renderCountPicker();
            renderPlayerRows();
            var pressed = el.countPicker.querySelector('[aria-pressed="true"]');
            if (pressed) pressed.focus();
          }
        }));
      })(n);
    }
  }

  function renderPlayerRows(focusSwatch) {
    clear(el.playerRows);
    for (var i = 0; i < setup.count; i++) el.playerRows.appendChild(playerRow(i));
    if (focusSwatch) {
      var again = el.playerRows.querySelector('[data-swatch="' + focusSwatch + '"]');
      if (again) again.focus();
    }
  }

  function playerRow(i) {
    var p = setup.players[i];
    var mark = h('span', { class: 'bullet', 'aria-hidden': 'true', style: { background: p.color }, text: initial(p.name || defaultName(i)) });
    var input = h('input', {
      class: 'name-input', type: 'text', maxlength: '16', autocomplete: 'off', spellcheck: 'false',
      'aria-label': 'Name of player ' + (i + 1), placeholder: defaultName(i)
    });
    input.value = p.name;
    input.addEventListener('input', function () {
      p.name = input.value;
      mark.textContent = initial(input.value || defaultName(i));
    });
    input.addEventListener('focus', function () { try { input.select(); } catch (e) { /* ignore */ } });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); el.startBtn.focus(); } });

    var swatches = h('div', { class: 'swatches', role: 'group', 'aria-label': 'Color for player ' + (i + 1) });
    COLORS.forEach(function (c) {
      var holder = -1;
      for (var j = 0; j < setup.count; j++) if (j !== i && setup.players[j].color === c.hex) holder = j;
      var label = c.name + (holder >= 0 ? ' (swap with player ' + (holder + 1) + ')' : '');
      swatches.appendChild(h('button', {
        type: 'button',
        class: 'swatch' + (holder >= 0 ? ' is-taken' : ''),
        'aria-pressed': String(p.color === c.hex),
        'aria-label': label, title: label,
        'data-swatch': i + ':' + c.hex,
        style: { '--c': c.hex },
        onclick: function () { pickColor(i, c.hex); }
      }, h('i')));
    });

    return h('li', { class: 'player-row' }, mark, input, swatches);
  }

  /* No two players may share a color: choosing a color someone else holds swaps with them. */
  function pickColor(i, hex) {
    var p = setup.players[i];
    if (p.color === hex) return;
    var other = null;
    setup.players.forEach(function (q, j) { if (j !== i && q.color === hex) other = j; });
    if (other !== null) setup.players[other].color = p.color;
    p.color = hex;
    renderPlayerRows(i + ':' + hex);
    if (other !== null && other < setup.count) {
      announce('Colors swapped with player ' + (other + 1) + '.');
    }
  }

  function setRounds(n) {
    setup.rounds = clampRounds(n);
    el.roundsInput.value = String(setup.rounds);
    el.roundsLess.disabled = setup.rounds <= MIN_ROUNDS;
    el.roundsMore.disabled = setup.rounds >= MAX_ROUNDS;
  }

  function readRoundsInput() {
    var n = parseInt(el.roundsInput.value, 10);
    setRounds(isNaN(n) ? setup.rounds : n);
  }

  function showSetup() {
    state = null; busy = false; picking = false;
    clearTimeout(toastTimer);
    el.toast.hidden = true;
    board('clearDestinations');
    el.app.setAttribute('data-screen', 'setup');
    el.play.hidden = true;
    el.setup.hidden = false;
    el.roundLabel.hidden = true;
    el.restartBtn.hidden = true;
    el.setupNote.hidden = true;
    renderCountPicker();
    renderPlayerRows();
    setRounds(setup.rounds);
    el.setup.scrollTop = 0;
  }

  function startGame() {
    lastCounts = {}; collectCtx = null;
    readRoundsInput();
    var players = [];
    for (var i = 0; i < setup.count; i++) {
      var name = String(setup.players[i].name || '').replace(/\s+/g, ' ').trim().slice(0, 16) || defaultName(i);
      setup.players[i].name = name;
      players.push({ name: name, color: setup.players[i].color });
    }
    saveSetup();

    try {
      state = Engine.createGame(DATA, { players: players, rounds: setup.rounds });
    } catch (e) {
      if (window.console) console.error(e);
      el.setupNote.textContent = 'The game could not start. Please reload the page and try again.';
      el.setupNote.hidden = false;
      return;
    }

    busy = false; picking = false;
    el.app.setAttribute('data-screen', 'play');
    el.setup.hidden = true;
    el.play.hidden = false;
    el.roundLabel.hidden = false;
    el.restartBtn.hidden = false;
    el.turnLast.hidden = true;
    el.turnLast.textContent = '';

    board('mount', el.map, DATA);
    if (!museumHooked) {
      board('onMuseumClick', function (code) { showMuseum(code); });
      museumHooked = true;
    }
    board('clearDestinations');

    render();
    announceTurn();
    focusPrimary();
  }

  /* --------------------------------------------------------------------- die */

  function setDie(face, label) {
    el.die.setAttribute('data-face', String(face || 0));
    el.die.setAttribute('aria-label', label || (face ? 'Die showing ' + face : 'Die, not rolled yet'));
  }

  function animateDie(value) {
    value = Math.max(1, Math.min(6, value | 0));
    if (reducedMotion()) { setDie(value); return Promise.resolve(); }
    return new Promise(function (resolve) {
      var ticks = 0, face = 0;
      el.die.classList.remove('is-landed');
      el.die.classList.add('is-rolling');
      var timer = setInterval(function () {
        var next;
        do { next = 1 + Math.floor(Math.random() * 6); } while (next === face);
        face = next;
        setDie(face, 'Rolling');
        if (++ticks >= 9) {
          clearInterval(timer);
          el.die.classList.remove('is-rolling');
          setDie(value);
          void el.die.offsetWidth;
          el.die.classList.add('is-landed');
          setTimeout(resolve, 320);
        }
      }, 80);
    });
  }

  /* ------------------------------------------------------------------ render */

  function render() {
    if (!state) return;
    var over = state.phase === 'over';
    el.roundNow.textContent = String(Math.min(state.round, state.maxRounds));
    el.roundMax.textContent = String(state.maxRounds);
    renderTurn();
    renderScores();
    syncBoard();
    if (!over && state.phase !== 'choose') hideDestList();
  }

  function museumAt(player) { return museumByStation[player.station] || null; }

  function renderTurn() {
    var over = state.phase === 'over';
    var p = current();
    clear(el.turnActions);
    el.turnCard.classList.toggle('is-over', over);

    if (over) {
      el.turnCard.style.setProperty('--turn-color', '#141414');
      el.turnBullet.style.background = '#141414';
      el.turnBullet.textContent = '';
      el.turnEyebrow.textContent = 'Final stop';
      el.turnName.textContent = 'Game over';
      el.turnWhere.textContent = winnerLine();
      el.turnPrompt.textContent = 'Thanks for riding the Museum Line.';
      setDie(0, 'Die');
      el.turnActions.appendChild(h('button', { type: 'button', class: 'btn btn-accent', text: 'See the results', onclick: showGameOver }));
      el.turnActions.appendChild(h('button', { type: 'button', class: 'btn', text: 'Play again', onclick: showSetup }));
      return;
    }

    var here = museumAt(p);
    el.turnCard.style.setProperty('--turn-color', p.color);
    el.turnBullet.style.background = p.color;
    el.turnBullet.textContent = initial(p.name);
    el.turnEyebrow.textContent = 'Now playing';
    el.turnName.textContent = p.name;
    el.turnWhere.textContent = 'At ' + (here ? here.name : stationName(p.station));

    if (state.phase === 'roll') {
      var opts = Engine.turnOptions(state) || {};
      setDie(0);
      el.turnActions.appendChild(h('button', { type: 'button', class: 'btn btn-primary', id: 'roll-move-btn', text: 'Roll to move', onclick: doRollMove }));
      if (opts.canCollect) {
        el.turnActions.appendChild(h('button', { type: 'button', class: 'btn btn-accent', id: 'roll-collect-btn', text: 'Roll to collect', onclick: doRollCollect }));
        el.turnPrompt.textContent = 'Roll to move on, or stay and roll to collect more here.';
      } else {
        el.turnPrompt.textContent = 'Roll the die to ride the subway.';
      }
    } else if (state.phase === 'choose') {
      setDie(state.roll);
      el.turnPrompt.textContent = 'You rolled ' + state.roll + '. Pick where to go.';
    } else if (state.phase === 'collect') {
      setDie(state.roll);
      el.turnPrompt.textContent = 'You reached ' + (here ? here.name : 'a museum') + '. Roll to see how many treasures you take.';
      el.turnActions.appendChild(h('button', { type: 'button', class: 'btn btn-accent', id: 'roll-treasure-btn', text: 'Roll for treasures', onclick: doRollCollect }));
    } else if (state.phase === 'pick') {
      setDie(state.roll);
      el.turnPrompt.textContent = 'You rolled ' + state.roll + '. Choose up to ' + plural(state.roll, 'treasure', 'treasures') + ' to take.';
      el.turnActions.appendChild(h('button', { type: 'button', class: 'btn btn-accent', id: 'pick-treasure-btn', text: 'Choose treasures', onclick: openPicker }));
    }
  }

  function setActionsDisabled(flag) {
    Array.prototype.forEach.call(el.turnActions.querySelectorAll('button'), function (b) { b.disabled = flag; });
  }

  function focusPrimary() {
    if (activeModal) return;
    var a = document.activeElement;
    if (a && a !== document.body && document.contains(a) && a.offsetParent !== null && !a.disabled) return;
    var btn = el.turnActions.querySelector('.btn-accent') || el.turnActions.querySelector('button');
    if (btn) { try { btn.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }

  /* holdIndex keeps the marker on a player whose turn is still being shown. */
  function renderScores(holdIndex) {
    clear(el.scoreList);
    var held = typeof holdIndex === 'number';
    var over = state.phase === 'over' && !held;
    state.players.forEach(function (p, i) {
      var isCurrent = !over && i === (held ? holdIndex : state.current);
      var isWinner = over && Array.isArray(state.winners) && state.winners.indexOf(p.id) >= 0;
      el.scoreList.appendChild(h('li', {
        class: 'score-row' + (isCurrent || isWinner ? ' is-current' : ''),
        'aria-current': isCurrent ? 'true' : null
      },
        bullet(p),
        h('span', { class: 'score-name', text: p.name }),
        isCurrent ? h('span', { class: 'score-tag', text: 'Up now' }) : null,
        isWinner ? h('span', { class: 'score-tag', text: 'Winner' }) : null,
        h('span', { class: 'score-count' + (lastCounts[p.id] !== undefined && lastCounts[p.id] !== p.treasures.length ? ' is-bump' : ''),
          'aria-label': plural(p.treasures.length, 'treasure', 'treasures'), text: String(p.treasures.length) })
      ));
      lastCounts[p.id] = p.treasures.length;
    });
    var left = totalStock();
    el.stockTotal.textContent = left === 0 ? 'No treasures left' : plural(left, 'treasure', 'treasures') + ' left';
  }

  function note(text) {
    el.turnLast.textContent = text;
    el.turnLast.hidden = !text;
  }

  function announceTurn() {
    var p = current();
    announce('Round ' + state.round + '. ' + p.name + ', your turn.');
    sfx('turn');
    el.turnCard.classList.remove('is-fresh'); void el.turnCard.offsetWidth; el.turnCard.classList.add('is-fresh');
    if (window.MapView && typeof window.MapView.focusStation === 'function') board('focusStation', p.station);
  }

  /* --------------------------------------------------------------- turn flow */

  function doRollMove() {
    if (busy || !state || state.phase !== 'roll') return;
    busy = true;
    setActionsDisabled(true);
    var p = current();
    var game = state;
    Engine.rollMove(state);
    sfx('roll');
    var roll = state.roll;
    var done = roll ? animateDie(roll) : Promise.resolve();
    done.then(function () {
      if (state !== game) return;
      busy = false;
      if (state.phase === 'choose' && state.destinations && state.destinations.length) {
        render();
        announce(p.name + ' rolled ' + roll + '. Pick where to go.');
        startPicking();
      } else {
        toast('No stop can be reached with that roll. The turn passes.');
        afterTurn();
      }
    });
  }

  function destLabel(d) {
    var m = d.museum ? museumByCode[d.museum] : null;
    return { title: m ? m.name : stationName(d.station), sub: m ? stationName(d.station) : (d.stoppedEarly ? 'End of the line' : '') };
  }

  function startPicking() {
    picking = true;
    clear(el.destList);
    state.destinations.forEach(function (d, i) {
      var label = destLabel(d);
      el.destList.appendChild(h('li', null, h('button', {
        type: 'button', class: 'dest-btn' + (d.museum ? ' has-museum' : ''),
        onclick: function () { onPick(i); }
      }, h('span', { text: label.title }), label.sub ? h('small', { text: label.sub }) : null)));
    });
    el.destWrap.open = false;
    el.destWrap.hidden = false;
    board('showDestinations', state.destinations, onPick);
  }

  function hideDestList() {
    el.destWrap.hidden = true;
    el.destWrap.open = false;
    clear(el.destList);
  }

  function onPick(i) {
    if (!picking || busy || !state || state.phase !== 'choose') return;
    var dest = state.destinations[i];
    if (!dest) return;
    picking = false;
    busy = true;
    var p = current();
    var game = state;
    hideDestList();
    board('clearDestinations');
    el.turnPrompt.textContent = 'Riding to ' + stationName(dest.station) + '.';

    var ride = board('animateMove', p.id, dest.path);
    if (reducedMotion()) sfx('hop', 0);
    else dest.path.forEach(function (_, k) { setTimeout(function () { if (state === game) sfx('hop', k); }, k * 220 + 110); });
    // Never let a stuck animation freeze the game.
    Promise.race([Promise.resolve(ride).catch(function () {}), wait(8000)]).then(function () {
      if (state !== game) return;
      Engine.chooseMove(state, i);
      busy = false;
      var m = dest.museum ? museumByCode[dest.museum] : null;
      if (state.phase === 'collect') {
        sfx('arrive');
        render();
        note('');
        announce(p.name + ' reached ' + (m ? m.name : stationName(dest.station)) + '. Roll for treasures.');
        focusPrimary();
        return;
      }
      if (m && stockCount(m.code) === 0) {
        sfx('empty');
        toast(m.name + ' has nothing left. Every treasure there has been collected.');
        note(p.name + ' rode to ' + m.name + ', but nothing was left.');
      } else {
        note(p.name + ' rolled ' + (state.lastEvent && state.lastEvent.type === 'moved' && state.lastEvent.roll || dest.path.length) + ' and rode to ' + stationName(dest.station) + '.');
      }
      afterTurn();
    });
  }

  function doRollCollect() {
    if (busy || !state) return;
    if (state.phase === 'pick') { openPicker(); return; }
    var canStay = state.phase === 'roll' && (Engine.turnOptions(state) || {}).canCollect;
    if (state.phase !== 'collect' && !canStay) return;
    busy = true;
    setActionsDisabled(true);

    var game = state;
    var p = current();
    var museum = museumAt(p);
    collectCtx = { game: game, player: p, seat: state.current, museum: museum, had: p.treasures.length, left: museum ? stockCount(museum.code) : 0 };

    Engine.rollCollect(state);
    sfx('roll');
    var roll = state.roll || 1;
    collectCtx.roll = roll;

    animateDie(roll).then(function () {
      if (state !== game) return;
      if (state.phase === 'pick') {
        busy = false;
        render();
        announce(p.name + ' rolled ' + roll + '. Choose up to ' + plural(roll, 'treasure', 'treasures') + '.');
        openPicker();
        return;
      }
      finishCollect();
    });
  }

  /* The engine has moved the treasures; show them off and pass the turn. */
  function finishCollect() {
    var c = collectCtx; collectCtx = null;
    if (!c || state !== c.game) return;
    var p = c.player, museum = c.museum;
    var got = p.treasures.slice(c.had);
    busy = true;
    board('setStock', stockCounts());
    renderScores(c.seat);
    if (!got.length) { busy = false; afterTurn(); return; }
    var where = museum ? museum.name : 'the museum';
    announce(p.name + ' collected ' + plural(got.length, 'treasure', 'treasures') + ' at ' + where + '.');
    showReveal(p, museum, got, c.roll, c.left, function () {
      if (state !== c.game) return;
      busy = false;
      note(p.name + ' collected ' + plural(got.length, 'treasure', 'treasures') + ' at ' + where + '.');
      afterTurn();
    });
  }

  /* ---------------------------------------------------------- treasure picker */

  function openPicker() {
    if (!state || state.phase !== 'pick' || !state.pick) return;
    var game = state;
    var p = current();
    var museum = museumByCode[state.pick.museum];
    var allow = state.pick.allowance;
    var shelf = (state.stock[museum.code] || []).slice();
    if (!collectCtx) collectCtx = { game: game, player: p, seat: state.current, museum: museum, had: p.treasures.length, left: shelf.length, roll: allow };
    var chosen = [];
    var decided = false;
    var modal, takeBtn, counter;

    function refresh() {
      counter.textContent = chosen.length + ' of ' + allow + ' chosen';
      counter.classList.toggle('is-full', chosen.length === allow);
      takeBtn.disabled = chosen.length === 0;
      takeBtn.textContent = chosen.length === 0 ? 'Choose a treasure' : 'Take ' + plural(chosen.length, 'treasure', 'treasures');
    }

    var cards = shelf.map(function (t) {
      var btn = h('button', { type: 'button', class: 'pick-card', 'aria-pressed': 'false', style: { '--c': p.color } },
        h('span', { class: 'pick-art' }, window.TreasureArt.thumb(museum.code, t.name)),
        h('span', { class: 'pick-text' },
          h('span', { class: 'pick-name', text: t.name }),
          h('span', { class: 'pick-note', text: t.note || '' })),
        h('span', { class: 'pick-check', 'aria-hidden': 'true' }));
      btn.addEventListener('click', function () {
        var at = chosen.indexOf(t.name);
        if (at >= 0) {
          chosen.splice(at, 1); btn.setAttribute('aria-pressed', 'false'); sfx('deselect');
        } else if (chosen.length >= allow) {
          sfx('full');
          counter.classList.remove('is-nudge'); void counter.offsetWidth; counter.classList.add('is-nudge');
          announce('You can take ' + allow + ' at most. Put one back to choose another.');
          return;
        } else {
          chosen.push(t.name); btn.setAttribute('aria-pressed', 'true'); sfx('select', chosen.length - 1);
        }
        refresh();
      });
      return h('li', null, btn);
    });

    function decide(names) {
      if (decided || state !== game || state.phase !== 'pick') return;
      decided = true;
      if (names) Engine.chooseTreasures(state, names); else Engine.pickRandom(state);
      modal.close(true);
      finishCollect();
    }

    counter = h('p', { class: 'pick-counter', 'aria-live': 'polite' });
    takeBtn = h('button', { type: 'button', class: 'btn btn-accent', onclick: function () { if (chosen.length) decide(chosen.slice()); } });
    var luckyBtn = h('button', { type: 'button', class: 'btn', text: 'Surprise me', onclick: function () { decide(null); } });

    modal = openModal({
      eyebrow: museum.name,
      title: p.name + ', choose your treasures',
      size: 'wide',
      body: [
        h('div', { class: 'pick-lead' },
          h('p', { text: 'You rolled ' + allow + '. Take up to ' + plural(allow, 'treasure', 'treasures') + ' from the ' + shelf.length + ' still here.' }),
          counter),
        h('ul', { class: 'pick-grid' }, cards)
      ],
      actions: [luckyBtn, takeBtn],
      focus: cards.length ? cards[0].firstChild : null,
      onClose: function () {
        // Closed without deciding: the choice stays open on the turn card.
        if (decided || state !== game) return;
        render();
        focusPrimary();
      }
    });
    refresh();
  }

  /* Called whenever the engine may have passed the turn or ended the game. */
  function afterTurn() {
    if (!state) return;
    render();
    if (state.phase === 'over') {
      announce('Game over. ' + winnerLine());
      showGameOver();
      return;
    }
    announceTurn();
    focusPrimary();
  }

  /* ---------------------------------------------------------- treasure reveal */

  function showReveal(player, museum, treasures, roll, leftBefore, onDone) {
    var where = museum ? museum.name : 'the museum';
    var body = [
      h('p', { class: 'reveal-lead', text: player.name + ' takes ' + plural(treasures.length, 'treasure', 'treasures') + ' home from ' + where + '.' })
    ];
    if (roll > leftBefore && leftBefore > 0) {
      body.push(h('p', { class: 'reveal-roll', text: 'You rolled ' + roll + '; only ' + leftBefore + (leftBefore === 1 ? ' was' : ' were') + ' left. You cleared the museum.' }));
    } else {
      var remain = museum ? stockCount(museum.code) : 0;
      body.push(h('p', { class: 'reveal-roll', text: 'You rolled ' + roll + '. ' + (remain === 0 ? 'The museum is now empty.' : plural(remain, 'treasure is', 'treasures are') + ' still waiting there.') }));
    }
    body.push(h('ol', { class: 'reveal-cards' }, treasures.map(function (t, i) {
      return h('li', { class: 'tcard', style: { '--i': String(i), '--c': player.color } },
        h('div', { class: 'tcard-top' },
          h('span', { class: 'tcard-museum', text: where }),
          h('span', { class: 'tcard-num', 'aria-hidden': 'true', text: String(i + 1) })),
        h('div', { class: 'tcard-art' }, window.TreasureArt.thumb(museum ? museum.code : where, t.name)),
        h('div', { class: 'tcard-body' },
          h('h3', { class: 'tcard-name', text: t.name }),
          h('p', { class: 'tcard-note', text: t.note || '' }),
          window.TreasureArt.credit(museum ? museum.code : where, t.name)
            ? h('p', { class: 'tcard-credit', text: window.TreasureArt.credit(museum ? museum.code : where, t.name) }) : null));
    })));

    var modal;
    sfx('collect');
    treasures.forEach(function (_, i) {
      setTimeout(function () { sfx('reveal', i); }, reducedMotion() ? 0 : 150 + i * 380);
    });
    setTimeout(function () { confetti(50 + treasures.length * 22, { x: 0.5, y: 0.28 }); }, 250);
    var cont = h('button', { type: 'button', class: 'btn btn-accent', text: 'Continue', onclick: function () { modal.close(); } });
    modal = openModal({
      eyebrow: 'Treasure found',
      title: treasures.length === 1 ? 'A new treasure for ' + player.name : 'New treasures for ' + player.name,
      size: treasures.length > 1 ? 'wide' : null,
      body: body,
      actions: [cont],
      focus: cont,
      onClose: onDone
    });
  }

  /* -------------------------------------------------------------- museum info */

  function takenBy(museum, treasureName) {
    if (!state) return null;
    for (var i = 0; i < state.players.length; i++) {
      var list = state.players[i].treasures || [];
      for (var j = 0; j < list.length; j++) {
        if (list[j].name === treasureName && findMuseum(list[j].museum) === museum) return state.players[i];
      }
    }
    return null;
  }

  function showMuseum(code) {
    var m = museumByCode[code];
    if (!m || !state) return;
    var remaining = (state.stock[code] || []).map(function (t) { return t.name; });
    var left = remaining.length;

    var rows = m.treasures.map(function (t) {
      var owner = remaining.indexOf(t.name) >= 0 ? null : takenBy(m, t.name);
      var gone = remaining.indexOf(t.name) < 0;
      return h('li', { class: gone ? 'is-gone' : null },
        window.TreasureArt.thumb(m.code, t.name, 'tart-sm'),
        h('span', { class: 'tname', text: t.name }),
        gone ? h('span', { class: 'credit' },
          owner ? bullet(owner, 'bullet-sm') : null,
          owner ? 'Collected by ' + owner.name : 'Collected') : null);
    });

    var modal;
    modal = openModal({
      eyebrow: 'Museum',
      title: m.name,
      body: [
        h('div', { class: 'info-meta' },
          h('span', { class: 'chip chip-dark', text: m.borough }),
          h('span', { class: 'chip', text: stationName(m.station) }),
          h('span', { class: 'chip', text: left === 0 ? 'No treasures left' : left + ' of ' + m.treasures.length + ' treasures left' })),
        h('div', { class: 'info-block' },
          h('h3', { text: 'Getting there in real life' }),
          h('p', { text: m.realRoute })),
        h('div', { class: 'info-block' },
          h('h3', { text: 'Getting there in the game' }),
          h('p', { text: m.terminus
            ? 'Any roll works. This is the end of the line, so the train stops here even if your roll is bigger than the ride.'
            : 'Exact roll needed. Your move must end on this station; riding past collects nothing.' })),
        h('div', { class: 'info-block' },
          h('h3', { text: 'Treasures' }),
          h('ul', { class: 'tlist' }, rows))
      ],
      actions: [h('button', { type: 'button', class: 'btn btn-primary', text: 'Close', onclick: function () { modal.close(); } })]
    });
  }

  /* -------------------------------------------------------------- collections */

  function collectionBlock(player) {
    var groups = [], index = {};
    (player.treasures || []).forEach(function (t) {
      var m = findMuseum(t.museum);
      var key = m ? m.code : String(t.museum);
      if (!index[key]) { index[key] = { name: m ? m.name : String(t.museum), items: [] }; groups.push(index[key]); }
      index[key].items.push(t);
    });
    var n = player.treasures.length;
    return h('section', { class: 'coll' },
      h('div', { class: 'coll-head' },
        bullet(player),
        h('h3', { text: player.name }),
        h('span', { class: 'coll-count', text: plural(n, 'treasure', 'treasures') })),
      groups.length === 0
        ? h('p', { class: 'coll-empty', text: 'Nothing yet. The first museum is only a roll away.' })
        : groups.map(function (g) {
          return h('div', { class: 'coll-museum' },
            h('h4', { text: g.name }),
            h('ul', { class: 'coll-items' }, g.items.map(function (t) {
              return h('li', { class: 'coll-item', style: { '--c': player.color } }, window.TreasureArt.thumb(t.museum, t.name, 'tart-sm'), h('div', null, h('b', { text: t.name }), h('span', { text: t.note || '' })));
            })));
        }));
  }

  function showCollections() {
    if (!state) return;
    var modal;
    modal = openModal({
      eyebrow: 'So far',
      title: 'Collections',
      drawer: true,
      body: state.players.map(collectionBlock),
      actions: [h('button', { type: 'button', class: 'btn btn-primary', text: 'Close', onclick: function () { modal.close(); } })]
    });
  }

  /* ---------------------------------------------------------------- game over */

  function winnerLine() {
    var ids = Array.isArray(state.winners) ? state.winners : [];
    var winners = ids.map(playerById).filter(Boolean);
    if (!winners.length) return 'The game is over.';
    var n = winners[0].treasures.length;
    if (winners.length === 1) return winners[0].name + ' wins with ' + plural(n, 'treasure', 'treasures') + '.';
    return listNames(winners.map(function (w) { return w.name; })) + ' share the win with ' + plural(n, 'treasure', 'treasures') + ' each.';
  }

  function showGameOver() {
    if (!state || state.phase !== 'over') return;
    sfx('win');
    confetti(160, { x: 0.3, y: 0.35 }); setTimeout(function () { confetti(160, { x: 0.7, y: 0.35 }); }, 350);
    var ids = Array.isArray(state.winners) ? state.winners : [];
    var winners = ids.map(playerById).filter(Boolean);
    var table = Engine.standings(state) || [];
    var rank = 0, prev = null;

    var rows = table.map(function (s, i) {
      if (s.count !== prev) { rank = i + 1; prev = s.count; }
      var won = ids.indexOf(s.id) >= 0;
      return h('li', { class: won ? 'is-winner' : null },
        h('span', { class: 'rank', text: String(rank) }),
        bullet(s),
        h('span', { class: 'sname', text: s.name }),
        won ? h('span', { class: 'score-tag', text: winners.length > 1 ? 'Shared win' : 'Winner' }) : null,
        h('span', { class: 'scount', 'aria-label': plural(s.count, 'treasure', 'treasures'), text: String(s.count) }));
    });

    var ordered = table.map(function (s) { return playerById(s.id); }).filter(Boolean);
    if (ordered.length !== state.players.length) ordered = state.players;

    var modal;
    modal = openModal({
      eyebrow: 'Final stop',
      title: winners.length > 1 ? 'A shared win' : 'We have a winner',
      size: 'wide',
      body: [
        h('div', { class: 'over-winner' },
          h('div', { class: 'bullets' }, winners.map(function (w) { return bullet(w, 'bullet-lg'); })),
          h('p', { text: winnerLine() })),
        h('p', { class: 'over-why', text: totalStock() === 0
          ? 'Every treasure in the city has been collected.'
          : 'All ' + state.maxRounds + ' rounds are complete.' }),
        h('h3', { class: 'section-title', text: 'Final standings' }),
        h('ol', { class: 'standings' }, rows),
        h('h3', { class: 'section-title', text: 'What everyone collected' }),
        ordered.map(collectionBlock)
      ],
      actions: [
        h('button', { type: 'button', class: 'btn', text: 'Look at the board', onclick: function () { modal.close(); } }),
        h('button', { type: 'button', class: 'btn btn-accent', text: 'Play again', onclick: function () { modal.close(true); showSetup(); focusStart(); } })
      ]
    });
  }

  function focusStart() { try { el.startBtn.focus(); } catch (e) { /* ignore */ } }

  /* ------------------------------------------------------------------ restart */

  function confirmRestart() {
    if (!state) return;
    var modal;
    modal = openModal({
      title: 'Restart the game?',
      size: 'narrow',
      body: h('p', { class: 'confirm-text', text: 'This ends the game in progress and takes you back to setup. Names and colors are kept.' }),
      actions: [
        h('button', { type: 'button', class: 'btn', text: 'Keep playing', onclick: function () { modal.close(); } }),
        h('button', { type: 'button', class: 'btn btn-primary', text: 'Restart', onclick: function () { modal.close(true); showSetup(); focusStart(); } })
      ]
    });
  }

  /* --------------------------------------------------------------------- init */

  function init() {
    DATA = window.GAME_DATA;
    Engine = window.Engine;

    el.app = $('app'); el.setup = $('setup'); el.play = $('play'); el.map = $('map');
    el.live = $('live'); el.modalRoot = $('modal-root'); el.toast = $('toast');
    el.roundLabel = $('round-label'); el.roundNow = $('round-now'); el.roundMax = $('round-max');
    el.restartBtn = $('restart-btn');
    el.soundBtn = $('sound-btn');
    if (el.soundBtn && window.Sfx) {
      var paintSound = function () {
        var on = !window.Sfx.isMuted();
        el.soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        el.soundBtn.setAttribute('aria-label', on ? 'Sound on' : 'Sound off');
        el.soundBtn.title = on ? 'Sound is on. Select to mute.' : 'Sound is off. Select to turn it on.';
      };
      el.soundBtn.addEventListener('click', function () { window.Sfx.setMuted(!window.Sfx.isMuted()); paintSound(); });
      paintSound();
    }
    el.countPicker = $('count-picker'); el.playerRows = $('player-rows');
    el.roundsInput = $('rounds-input'); el.roundsLess = $('rounds-less'); el.roundsMore = $('rounds-more');
    el.setupNote = $('setup-note'); el.startBtn = $('start-btn');
    el.turnCard = $('turn-card'); el.turnBullet = $('turn-bullet'); el.turnEyebrow = $('turn-eyebrow');
    el.turnName = $('turn-name'); el.turnWhere = $('turn-where'); el.die = $('die');
    el.turnPrompt = $('turn-prompt'); el.turnActions = $('turn-actions');
    el.destWrap = $('dest-wrap'); el.destList = $('dest-list'); el.turnLast = $('turn-last');
    el.scoreList = $('score-list'); el.stockTotal = $('stock-total');
    el.collectionBtn = $('collection-btn');

    if (!el.app || !DATA || !Engine) {
      if (window.console) console.error('Museum Line: missing page shell, GAME_DATA or Engine.');
      return;
    }

    DATA.museums.forEach(function (m) { museumByCode[m.code] = m; museumByStation[m.station] = m; });
    DATA.stations.forEach(function (s) { stationById[s.id] = s; });

    initSetup();

    el.roundsLess.addEventListener('click', function () { readRoundsInput(); setRounds(setup.rounds - 1); });
    el.roundsMore.addEventListener('click', function () { readRoundsInput(); setRounds(setup.rounds + 1); });
    el.roundsInput.addEventListener('change', readRoundsInput);
    el.roundsInput.addEventListener('blur', readRoundsInput);
    el.roundsInput.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowUp') { e.preventDefault(); readRoundsInput(); setRounds(setup.rounds + 1); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); readRoundsInput(); setRounds(setup.rounds - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); readRoundsInput(); }
    });
    el.startBtn.addEventListener('click', startGame);
    el.restartBtn.addEventListener('click', confirmRestart);
    el.collectionBtn.addEventListener('click', showCollections);

    showSetup();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

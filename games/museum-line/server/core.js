/* Museum Line online play: the referee.
   Pure logic with no platform code, so the same file runs inside the Supabase Edge
   Function and inside the local test server. All dice are rolled here, never in a browser.

   createReferee({ Engine, DATA, store, now, random }) -> async handle(request) -> { status, body }

   store: { load(code) -> row | null, insert(row) -> boolean, update(row, expectedVersion) -> boolean,
            cleanup(olderThanIso) }
   row:   { code, version, room, seats, updated_at }
   room:  what every player may see (no secrets).   seats: [{ seat, token }] kept private.
*/
function createReferee(deps) {
  var Engine = deps.Engine, DATA = deps.DATA, store = deps.store;
  var now = deps.now || function () { return Date.now(); };
  var random = deps.random || Math.random;          // the dice
  var codeRandom = deps.codeRandom || Math.random;  // room codes

  var COLORS = ['#EE352E', '#0039A6', '#00933C', '#FF6319', '#B933AD', '#996633'];
  var CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // no 0, O, 1, I or L
  var MAX_PLAYERS = 6, MIN_ROUNDS = 5, MAX_ROUNDS = 60;
  var TURN_SECONDS = 90;                // time allowed for each step of a turn
  var KEEP_DAYS = 7;                    // a room is kept this long after its last move
  var MAX_SEATS = 24;                   // seats ever handed out in one room, counting players who left
  var MAX_ROOMS = 5000;                 // rooms kept at once, so nobody can fill the database

  function fail(status, message) { var e = new Error(message); e.status = status; throw e; }

  function cleanName(name, fallback) {
    var s = String(name == null ? '' : name).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
    return s || fallback;
  }
  function cleanCode(code) { return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); }
  function clampRounds(n) {
    n = Math.floor(Number(n));
    if (!(n >= MIN_ROUNDS)) n = (DATA.rules && DATA.rules.rounds) || 30;
    return Math.max(MIN_ROUNDS, Math.min(MAX_ROUNDS, n));
  }
  function token() {
    var s = '';
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      var a = new Uint8Array(18); crypto.getRandomValues(a);
      for (var i = 0; i < a.length; i++) s += ('0' + a[i].toString(16)).slice(-2);
      return s;
    }
    for (var j = 0; j < 36; j++) s += Math.floor(random() * 16).toString(16);
    return s;
  }
  function newCode() {
    var s = '';
    for (var i = 0; i < 5; i++) s += CODE_ALPHABET.charAt(Math.floor(codeRandom() * CODE_ALPHABET.length));
    return s;
  }
  function freeColor(room, wanted) {
    var used = {};
    room.players.forEach(function (p) { if (!p.gone) used[p.color] = true; });
    if (COLORS.indexOf(wanted) >= 0 && !used[wanted]) return wanted;
    for (var i = 0; i < COLORS.length; i++) if (!used[COLORS[i]]) return COLORS[i];
    return COLORS[0];
  }
  function iso(ms) { return new Date(ms).toISOString(); }

  function stamp(room) {
    var t = now();
    room.updatedAt = iso(t);
    room.expiresAt = iso(t + KEEP_DAYS * 86400000);
    room.turnDeadline = room.status === 'playing' ? iso(t + TURN_SECONDS * 1000) : null;
  }

  // The engine keeps the board data and the dice on its state; neither is stored.
  function wake(room) {
    var s = room.state;
    s.data = DATA; s.rng = random;
    return s;
  }
  function sleep(room) {
    if (room.state) { delete room.state.data; delete room.state.rng; }
  }

  function seatFor(row, tok) {
    if (!tok) return null;
    for (var i = 0; i < row.seats.length; i++) if (row.seats[i].token === tok) return row.room.players[row.seats[i].seat] || null;
    return null;
  }

  function reply(row, extra) {
    var body = { ok: true, room: row.room, version: row.version, serverNow: iso(now()) };
    if (extra) for (var k in extra) body[k] = extra[k];
    return { status: 200, body: body };
  }

  async function save(row, expected) {
    sleep(row.room);
    row.version = expected + 1;
    row.room.version = row.version;
    row.updated_at = row.room.updatedAt;
    var ok = await store.update(row, expected);
    if (!ok) fail(409, 'Someone else moved at the same moment. Please try again.');
    return row;
  }

  async function need(code) {
    var row = await store.load(cleanCode(code));
    if (!row) fail(404, 'No game was found with that code. It may have expired.');
    return row;
  }

  var actions = {
    async create(req) {
      try { await store.cleanup(iso(now() - KEEP_DAYS * 86400000)); } catch (e) { /* best effort */ }
      if (store.count && (await store.count()) >= MAX_ROOMS) fail(503, 'Too many games are in progress right now. Please try again later.');
      var room = {
        code: '', version: 1, status: 'lobby', rounds: clampRounds(req.rounds), turnSeconds: TURN_SECONDS,
        players: [], state: null, turnDeadline: null, createdAt: iso(now())
      };
      room.players.push({ seat: 0, name: cleanName(req.name, 'Player 1'), color: freeColor(room, req.color), host: true, gone: false, pid: null });
      stamp(room);
      var tok = token();
      for (var tries = 0; tries < 6; tries++) {
        room.code = newCode();
        var row = { code: room.code, version: 1, room: room, seats: [{ seat: 0, token: tok }], updated_at: room.updatedAt };
        if (await store.insert(row)) return reply(row, { seat: 0, token: tok });
      }
      fail(503, 'Could not create a game just now. Please try again.');
    },

    async get(req) {
      // "Anything new?" is asked constantly, so answer it from the version number alone
      // and read the whole game only when it has changed.
      if (req.since && store.version) {
        var ver = await store.version(cleanCode(req.code));
        if (ver === null) fail(404, 'No game was found with that code. It may have expired.');
        if (Number(req.since) === ver) return { status: 200, body: { ok: true, unchanged: true, version: ver, serverNow: iso(now()) } };
      }
      var row = await need(req.code);
      if (req.since && Number(req.since) === row.version) return { status: 200, body: { ok: true, unchanged: true, version: row.version, serverNow: iso(now()) } };
      var me = seatFor(row, req.token);
      return reply(row, me ? { seat: me.seat } : null);
    },

    async join(req) {
      var row = await need(req.code);
      var room = row.room, v = row.version;
      var me = seatFor(row, req.token);
      if (me && !me.gone) return reply(row, { seat: me.seat, token: req.token });       // already seated: rejoin
      if (room.status !== 'lobby') fail(403, 'That game has already started, so new players cannot join.');
      var seated = room.players.filter(function (p) { return !p.gone; });
      if (seated.length >= MAX_PLAYERS || room.players.length >= MAX_SEATS) fail(403, 'That game is full.');
      var seat = room.players.length;
      room.players.push({ seat: seat, name: cleanName(req.name, 'Player ' + (seated.length + 1)), color: freeColor(room, req.color), host: false, gone: false, pid: null });
      var tok = token();
      row.seats.push({ seat: seat, token: tok });
      stamp(room);
      await save(row, v);
      return reply(row, { seat: seat, token: tok });
    },

    async start(req) {
      var row = await need(req.code);
      var room = row.room, v = row.version;
      var me = seatFor(row, req.token);
      if (!me || me.gone) fail(403, 'You are not in this game.');
      if (!me.host) fail(403, 'Only the player who created the game can start it.');
      if (room.status !== 'lobby') fail(409, 'The game has already started.');
      var seated = room.players.filter(function (p) { return !p.gone; });
      if (seated.length < 2) fail(409, 'At least two players are needed.');
      if (req.rounds) room.rounds = clampRounds(req.rounds);
      seated.forEach(function (p, i) { p.pid = i; });
      room.state = Engine.createGame(DATA, {
        players: seated.map(function (p) { return { name: p.name, color: p.color }; }), rounds: room.rounds, rng: random
      });
      room.status = 'playing';
      stamp(room);
      await save(row, v);
      return reply(row, { seat: me.seat });
    },

    async act(req) {
      var row = await need(req.code);
      var room = row.room, v = row.version;
      var me = seatFor(row, req.token);
      if (!me || me.gone) fail(403, 'You are not in this game.');
      if (room.status !== 'playing') fail(409, room.status === 'over' ? 'The game is over.' : 'The game has not started yet.');
      var s = wake(room);
      if (s.players[s.current].id !== me.pid) fail(409, 'It is not your turn.');
      try {
        if (req.type === 'rollMove') Engine.rollMove(s);
        else if (req.type === 'chooseMove') Engine.chooseMove(s, Math.floor(Number(req.arg)));
        else if (req.type === 'rollCollect') Engine.rollCollect(s);
        else if (req.type === 'chooseTreasures') Engine.chooseTreasures(s, Array.isArray(req.arg) ? req.arg.map(String) : []);
        else if (req.type === 'pickRandom') Engine.pickRandom(s);
        else fail(400, 'Unknown move.');
      } catch (e) {
        if (e.status) throw e;
        fail(409, 'That move is not allowed right now.');
      }
      if (s.phase === 'over') room.status = 'over';
      stamp(room);
      await save(row, v);
      return reply(row, { seat: me.seat });
    },

    // Any player may pass the turn of someone who has run out of time.
    async skip(req) {
      var row = await need(req.code);
      var room = row.room, v = row.version;
      var me = seatFor(row, req.token);
      if (!me || me.gone) fail(403, 'You are not in this game.');
      if (room.status !== 'playing') fail(409, 'There is no turn to skip.');
      if (!room.turnDeadline || now() < Date.parse(room.turnDeadline)) fail(409, 'That player still has time left.');
      var s = wake(room);
      Engine.skipTurn(s);
      if (s.phase === 'over') room.status = 'over';
      stamp(room);
      await save(row, v);
      return reply(row, { seat: me.seat });
    },

    async leave(req) {
      var row = await need(req.code);
      var room = row.room, v = row.version;
      var me = seatFor(row, req.token);
      if (!me || me.gone) fail(403, 'You are not in this game.');
      me.gone = true;
      if (room.status === 'playing') {
        var s = wake(room);
        Engine.leaveGame(s, me.pid);
        if (s.phase === 'over') room.status = 'over';
      } else if (room.status === 'lobby' && me.host) {
        me.host = false;
        var next = room.players.filter(function (p) { return !p.gone; })[0];
        if (next) next.host = true;
      }
      stamp(room);
      await save(row, v);
      return reply(row, { seat: me.seat, left: true });
    }
  };

  return async function handle(req) {
    try {
      if (!req || typeof req !== 'object' || Array.isArray(req)) req = {};
      // Only our own action names: never something inherited such as "constructor".
      var fn = typeof req.action === 'string' && Object.prototype.hasOwnProperty.call(actions, req.action) ? actions[req.action] : null;
      if (!fn) fail(400, 'Unknown request.');
      return await fn(req);
    } catch (e) {
      if (e && e.status) return { status: e.status, body: { ok: false, error: e.message } };
      return { status: 500, body: { ok: false, error: 'Something went wrong on the server.' } };
    }
  };
}

if (typeof module !== 'undefined' && module.exports) module.exports = { createReferee: createReferee };

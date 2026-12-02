/* Tests for the online referee, run against an in-memory store:  node games/museum-line/server/core.test.js */
var assert = require('assert');
var path = require('path');
var Engine = require('../src/engine.js');
var DATA = require(path.join(__dirname, '..', 'data', 'nyc_museum_game_data.json'));
var createReferee = require('./core.js').createReferee;

function memoryStore() {
  var rows = {};
  return {
    rows: rows, loads: 0,
    async load(code) { this.loads++; return rows[code] ? JSON.parse(JSON.stringify(rows[code])) : null; },
    async version(code) { return rows[code] ? rows[code].version : null; },
    async insert(row) { if (rows[row.code]) return false; rows[row.code] = JSON.parse(JSON.stringify(row)); return true; },
    async update(row, expected) {
      if (!rows[row.code] || rows[row.code].version !== expected) return false;
      rows[row.code] = JSON.parse(JSON.stringify(row)); return true;
    },
    async cleanup(before) { Object.keys(rows).forEach(function (k) { if (rows[k].updated_at < before) delete rows[k]; }); }
  };
}

function dice(list) { var i = 0; return function () { var v = list[i++ % list.length]; return (v - 1) / 6 + 0.01; }; }

var passed = 0, failed = 0, tests = [];
function test(name, fn) { tests.push([name, fn]); }

async function setup(opts) {
  opts = opts || {};
  var clock = { t: Date.parse('2026-12-02T12:00:00Z') };
  var store = memoryStore();
  var handle = createReferee({ Engine: Engine, DATA: DATA, store: store, now: function () { return clock.t; }, random: opts.random || Math.random });
  var a = (await handle({ action: 'create', name: 'Ana', color: '#EE352E', rounds: 5 })).body;
  var b = (await handle({ action: 'join', code: a.room.code, name: 'Ben', color: '#EE352E' })).body;
  return { handle: handle, store: store, clock: clock, code: a.room.code, a: a, b: b };
}

test('create and join: codes, colours, private tokens', async function () {
  var g = await setup();
  assert.ok(/^[A-HJ-NP-Z2-9]{5}$/.test(g.code));
  assert.strictEqual(g.a.room.status, 'lobby');
  assert.strictEqual(g.b.room.players.length, 2);
  assert.notStrictEqual(g.b.room.players[1].color, '#EE352E', 'a taken colour is swapped for a free one');
  assert.ok(g.a.token && g.b.token && g.a.token !== g.b.token);
  assert.ok(JSON.stringify(g.b.room).indexOf(g.a.token) < 0, 'tokens never appear in the public room');
  var lower = await g.handle({ action: 'get', code: g.code.toLowerCase() });
  assert.strictEqual(lower.status, 200);
  assert.strictEqual((await g.handle({ action: 'get', code: 'ZZZZZ' })).status, 404);
});

test('only the host starts, and only with two players', async function () {
  var g = await setup();
  assert.strictEqual((await g.handle({ action: 'start', code: g.code, token: g.b.token })).status, 403);
  assert.strictEqual((await g.handle({ action: 'start', code: g.code, token: 'nope' })).status, 403);
  var s = await g.handle({ action: 'start', code: g.code, token: g.a.token });
  assert.strictEqual(s.status, 200);
  assert.strictEqual(s.body.room.status, 'playing');
  assert.strictEqual(s.body.room.state.players.length, 2);
  assert.strictEqual(s.body.room.state.data, undefined, 'board data is not sent or stored');
  assert.ok(s.body.room.turnDeadline);
  assert.strictEqual((await g.handle({ action: 'join', code: g.code, name: 'Cy' })).status, 403, 'no joining after the start');
});

test('moves: only the current player, dice rolled on the server, state survives storage', async function () {
  var g = await setup({ random: dice([3, 2]) });
  await g.handle({ action: 'start', code: g.code, token: g.a.token });
  assert.strictEqual((await g.handle({ action: 'act', code: g.code, token: g.b.token, type: 'rollMove' })).status, 409);
  var r = (await g.handle({ action: 'act', code: g.code, token: g.a.token, type: 'rollMove' })).body;
  assert.strictEqual(r.room.state.phase, 'choose'); assert.strictEqual(r.room.state.roll, 3);
  var i = r.room.state.destinations.findIndex(function (d) { return d.station === 'lex68'; });
  var m = (await g.handle({ action: 'act', code: g.code, token: g.a.token, type: 'chooseMove', arg: i })).body;
  assert.strictEqual(m.room.state.phase, 'collect');
  var c = (await g.handle({ action: 'act', code: g.code, token: g.a.token, type: 'rollCollect' })).body;
  assert.strictEqual(c.room.state.phase, 'pick'); assert.strictEqual(c.room.state.pick.allowance, 2);
  var names = c.room.state.stock.FRK.slice(0, 2).map(function (t) { return t.name; });
  assert.strictEqual((await g.handle({ action: 'act', code: g.code, token: g.a.token, type: 'chooseTreasures', arg: ['x'] })).status, 409);
  var t = (await g.handle({ action: 'act', code: g.code, token: g.a.token, type: 'chooseTreasures', arg: names })).body;
  assert.strictEqual(t.room.state.players[0].treasures.length, 2);
  assert.strictEqual(t.room.state.current, 1);
  assert.strictEqual(t.version, 7);
  var same = (await g.handle({ action: 'get', code: g.code, since: 7 })).body;
  assert.strictEqual(same.unchanged, true);
});

test('skip: only after the deadline, by any player', async function () {
  var g = await setup();
  await g.handle({ action: 'start', code: g.code, token: g.a.token });
  assert.strictEqual((await g.handle({ action: 'skip', code: g.code, token: g.b.token })).status, 409);
  g.clock.t += 91 * 1000;
  var s = await g.handle({ action: 'skip', code: g.code, token: g.b.token });
  assert.strictEqual(s.status, 200);
  assert.strictEqual(s.body.room.state.current, 1);
  assert.strictEqual(s.body.room.state.lastEvent.type, 'skipped');
  assert.strictEqual((await g.handle({ action: 'skip', code: g.code, token: g.a.token })).status, 409, 'the deadline was reset');
});

test('leave: treasures go back, and the last player wins', async function () {
  var g = await setup({ random: dice([3, 6]) });
  var j3 = await g.handle({ action: 'join', code: g.code, name: 'Cy' });
  assert.strictEqual(j3.status, 200, JSON.stringify(j3.body));
  var c3 = j3.body;
  await g.handle({ action: 'start', code: g.code, token: g.a.token });
  var r = (await g.handle({ action: 'act', code: g.code, token: g.a.token, type: 'rollMove' })).body;
  var i = r.room.state.destinations.findIndex(function (d) { return d.station === 'lex68'; });
  await g.handle({ action: 'act', code: g.code, token: g.a.token, type: 'chooseMove', arg: i });
  var c = (await g.handle({ action: 'act', code: g.code, token: g.a.token, type: 'rollCollect' })).body;
  assert.strictEqual(c.room.state.players[0].treasures.length, 6);
  var l = (await g.handle({ action: 'leave', code: g.code, token: g.a.token })).body;
  assert.strictEqual(l.room.state.players[0].left, true);
  assert.strictEqual(l.room.state.stock.FRK.length, 6);
  assert.strictEqual(l.room.status, 'playing');
  assert.strictEqual((await g.handle({ action: 'act', code: g.code, token: g.a.token, type: 'rollMove' })).status, 403);
  var l2 = (await g.handle({ action: 'leave', code: g.code, token: g.b.token })).body;
  assert.strictEqual(l2.room.status, 'over');
  assert.deepStrictEqual(l2.room.state.winners, [c3.room.players[2].seat]);
});

test('rejoin with a token, host handover in the lobby, expiry cleanup', async function () {
  var g = await setup();
  var again = (await g.handle({ action: 'join', code: g.code, token: g.b.token, name: 'Other' })).body;
  assert.strictEqual(again.seat, 1); assert.strictEqual(again.room.players.length, 2);
  var l = (await g.handle({ action: 'leave', code: g.code, token: g.a.token })).body;
  assert.strictEqual(l.room.players[1].host, true);
  g.clock.t += 8 * 86400000;
  await g.handle({ action: 'create', name: 'New' });
  assert.strictEqual((await g.handle({ action: 'get', code: g.code })).status, 404, 'rooms idle for over a week are removed');
});

test('two moves at once: the second is refused, not lost', async function () {
  var g = await setup();
  await g.handle({ action: 'start', code: g.code, token: g.a.token });
  var both = await Promise.all([
    g.handle({ action: 'act', code: g.code, token: g.a.token, type: 'rollMove' }),
    g.handle({ action: 'act', code: g.code, token: g.a.token, type: 'rollMove' })
  ]);
  var codes = both.map(function (r) { return r.status; }).sort();
  assert.deepStrictEqual(codes, [200, 409]);
});

test('odd requests are refused cleanly', async function () {
  var g = await setup();
  var bad = ['constructor', 'toString', '__proto__', 'hasOwnProperty', '', null, 5, { a: 1 }];
  for (var i = 0; i < bad.length; i++) {
    var r = await g.handle({ action: bad[i], code: g.code });
    assert.strictEqual(r.status, 400, 'action ' + String(bad[i]));
    assert.strictEqual(r.body.ok, false);
  }
  assert.strictEqual((await g.handle('hello')).status, 400);
  assert.strictEqual((await g.handle([1, 2])).status, 400);
  var odd = await g.handle({ action: 'get', code: "x' or 1=1 --", token: { $ne: null } });
  assert.strictEqual(odd.status, 404, 'a strange code finds nothing');
  var peek = await g.handle({ action: 'get', code: g.code });
  assert.strictEqual(JSON.stringify(peek.body).indexOf(g.a.token), -1, 'seat tokens never appear in replies');
  assert.strictEqual(JSON.stringify(peek.body).indexOf('seats'), -1);
  var hack = await g.handle({ action: 'act', code: g.code, token: 'guess', type: 'rollMove' });
  assert.strictEqual(hack.status, 403, 'no move without a real seat token');
});

test('one room cannot grow without limit', async function () {
  var g = await setup();
  var last = null;
  for (var i = 0; i < 40; i++) {
    var j = await g.handle({ action: 'join', code: g.code, name: 'P' + i });
    last = j.status;
    if (j.status !== 200) break;
    await g.handle({ action: 'leave', code: g.code, token: j.body.token });
  }
  assert.strictEqual(last, 403, 'joining and leaving over and over is cut off');
});

test('a quiet "anything new?" check never reads the whole game', async function () {
  var g = await setup();
  var v = (await g.handle({ action: 'get', code: g.code })).body.version;
  var before = g.store.loads;
  for (var i = 0; i < 20; i++) {
    var r = await g.handle({ action: 'get', code: g.code, token: g.a.token, since: v });
    assert.strictEqual(r.body.unchanged, true);
  }
  assert.strictEqual(g.store.loads, before, 'no full reads while nothing changes');
  await g.handle({ action: 'start', code: g.code, token: g.a.token });
  var fresh = await g.handle({ action: 'get', code: g.code, token: g.a.token, since: v });
  assert.strictEqual(fresh.body.version, v + 1); assert.ok(fresh.body.room.state);
  assert.strictEqual((await g.handle({ action: 'get', code: 'ZZZZZ', since: 3 })).status, 404);
});

(async function () {
  for (var k = 0; k < tests.length; k++) {
    try { await tests[k][1](); passed++; console.log('ok   ' + tests[k][0]); }
    catch (e) { failed++; console.log('FAIL ' + tests[k][0] + '\n     ' + (e && e.message)); }
  }
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();

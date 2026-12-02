/* Tests for engine.js. Run: node engine.test.js (no dependencies). */
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var Engine = require("./engine.js");
// Roll to collect, then take the allowance at random when a choice is offered.
function collectAll(state) { Engine.rollCollect(state); if (state.phase === "pick") { Engine.pickRandom(state); } return state; }

var DATA = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "nyc_museum_game_data.json"), "utf8"));
var NB = Engine.neighbours(DATA);
var MUSEUM_AT = {};
DATA.museums.forEach(function (m) { MUSEUM_AT[m.station] = m.code; });
var TOTAL = 126;

// ---------- helpers ----------
var passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("ok   " + name); }
  catch (e) { failed++; console.log("FAIL " + name + "\n     " + (e && e.stack ? e.stack.split("\n").slice(0, 4).join("\n     ") : e)); }
}
function die(n) { return (n - 1) / 6 + 0.01; }          // rng value that rolls n
// Scripted rng: plays the queue, then keeps returning `rest` (default 0).
function script(values, rest) {
  var q = values.slice();
  var f = function () { return q.length ? q.shift() : (rest === undefined ? 0 : rest); };
  f.left = function () { return q.length; };
  return f;
}
function dice() { return script(Array.prototype.map.call(arguments, die)); }
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function people(n) {
  var out = [];
  for (var i = 0; i < n; i++) { out.push({ name: "P" + (i + 1), color: "#00000" + i }); }
  return out;
}
function game(n, rng, rounds) { return Engine.createGame(DATA, { players: people(n), rounds: rounds, rng: rng }); }
function destIndex(state, station) {
  for (var i = 0; i < state.destinations.length; i++) { if (state.destinations[i].station === station) { return i; } }
  assert.fail("no destination " + station + " in [" + state.destinations.map(function (d) { return d.station; }).join(", ") + "]");
}
function stockTotal(state) {
  return Object.keys(state.stock).reduce(function (n, k) { return n + state.stock[k].length; }, 0);
}
function heldTotal(state) {
  return state.players.reduce(function (n, p) { return n + p.treasures.length; }, 0);
}
// Independent reference: every end station of a legal move, with its shortest length.
function reference(start, roll) {
  // Independent of the engine: distances by repeated relaxation (Bellman Ford style).
  var dist = {}, changed = true;
  Object.keys(NB).forEach(function (k) { dist[k] = Infinity; });
  dist[start] = 0;
  while (changed) {
    changed = false;
    Object.keys(NB).forEach(function (k) {
      NB[k].forEach(function (n) { if (dist[k] + 1 < dist[n]) { dist[n] = dist[k] + 1; changed = true; } });
    });
  }
  var ends = {};
  Object.keys(NB).forEach(function (k) {
    if (k === start) { return; }
    if (dist[k] === roll || (NB[k].length === 1 && dist[k] < roll)) { ends[k] = dist[k]; }
  });
  return ends;
}
function checkDestinations(start, roll, dests) {
  var ref = reference(start, roll);
  assert.deepStrictEqual(dests.map(function (d) { return d.station; }).sort(), Object.keys(ref).sort(),
    "end stations from " + start + " with roll " + roll);
  var seenEnds = {};
  dests.forEach(function (d) {
    assert.ok(!seenEnds[d.station], "duplicate destination " + d.station); seenEnds[d.station] = true;
    assert.strictEqual(d.path[d.path.length - 1], d.station, "path ends on the destination");
    assert.strictEqual(d.path.length, ref[d.station], "shortest path kept for " + d.station);
    assert.ok(d.path.length >= 1 && d.path.length <= roll);
    var all = [start].concat(d.path);
    assert.strictEqual(new Set(all).size, all.length, "no station revisited (start included): " + all.join(">"));
    for (var i = 0; i + 1 < all.length; i++) {
      assert.ok(NB[all[i]].indexOf(all[i + 1]) !== -1, all[i] + " and " + all[i + 1] + " are adjacent");
    }
    for (var j = 0; j < d.path.length - 1; j++) {
      assert.ok(NB[d.path[j]].length !== 1, "a path never passes through a dead end");
    }
    assert.strictEqual(d.stoppedEarly, d.path.length < roll);
    if (d.stoppedEarly) { assert.strictEqual(NB[d.station].length, 1, "early stop only at a dead end"); }
    assert.strictEqual(d.museum, MUSEUM_AT[d.station] || null, "museum only when the move ends on it");
  });
}

// ---------- data and helper ----------
test("data sanity: 60 stations, 11 lines, 21 museums, 126 treasures, 7 dead ends that all hold museums", function () {
  assert.strictEqual(DATA.stations.length, 60);
  assert.strictEqual(DATA.lines.length, 11);
  assert.strictEqual(DATA.museums.length, 21);
  assert.strictEqual(DATA.museums.reduce(function (n, m) { return n + m.treasures.length; }, 0), TOTAL);
  var dead = Object.keys(NB).filter(function (k) { return NB[k].length === 1; });
  assert.deepStrictEqual(dead.sort(), ["a190", "a36", "delancey", "epkwy", "hy", "snug", "willets"]);
  dead.forEach(function (k) { assert.ok(MUSEUM_AT[k], k + " holds a museum"); });
});

test("neighbours: undirected, covers every station, no self links or duplicates", function () {
  assert.strictEqual(Object.keys(NB).length, 60);
  assert.deepStrictEqual(NB.gc.slice().sort(), ["bryant", "lex51", "park33", "tsq", "vernon"]);
  assert.deepStrictEqual(NB.hy, ["tsq"]);
  Object.keys(NB).forEach(function (a) {
    assert.ok(NB[a].length >= 1, a + " is connected");
    assert.strictEqual(new Set(NB[a]).size, NB[a].length);
    NB[a].forEach(function (b) {
      assert.notStrictEqual(a, b);
      assert.ok(NB[b].indexOf(a) !== -1, b + " links back to " + a);
    });
  });
});

// ---------- setup ----------
test("createGame: everyone at Grand Central, full stock, round 1, phase roll", function () {
  var s = game(3, dice());
  assert.strictEqual(s.players.length, 3);
  s.players.forEach(function (p, i) {
    assert.strictEqual(p.id, i); assert.strictEqual(p.name, "P" + (i + 1));
    assert.strictEqual(p.station, "gc"); assert.deepStrictEqual(p.treasures, []);
  });
  assert.strictEqual(s.current, 0); assert.strictEqual(s.round, 1);
  assert.strictEqual(s.maxRounds, 30, "defaults to data.rules.rounds");
  assert.strictEqual(s.phase, "roll"); assert.strictEqual(s.roll, null);
  assert.deepStrictEqual(s.destinations, []); assert.strictEqual(s.winners, null);
  assert.strictEqual(Object.keys(s.stock).length, 21);
  Object.keys(s.stock).forEach(function (k) { assert.strictEqual(s.stock[k].length, 6); });
  assert.strictEqual(stockTotal(s), TOTAL);
  assert.strictEqual(s.data, DATA);
  assert.deepStrictEqual(Engine.turnOptions(s), { canMove: true, canCollect: false });
  assert.strictEqual(game(2, dice(), 7).maxRounds, 7);
  // stock is a copy: emptying it must not touch the data
  s.stock.FRK.length = 0;
  assert.strictEqual(DATA.museums[0].treasures.length, 6);
  // state is plain JSON apart from rng
  var copy = Object.assign({}, s); delete copy.rng;
  assert.deepStrictEqual(JSON.parse(JSON.stringify(copy)), copy);
});

test("createGame: rejects missing players and bad rounds", function () {
  assert.throws(function () { Engine.createGame(DATA, { players: [] }); }, /player/);
  assert.throws(function () { Engine.createGame(DATA, {}); }, /player/);
  assert.throws(function () { Engine.createGame(DATA, { players: people(2), rounds: 0 }); }, /rounds/);
});

// ---------- movement ----------
[1, 2, 3, 4, 5, 6].forEach(function (roll) {
  test("move enumeration from Grand Central, roll " + roll, function () {
    var s = game(2, dice(roll));
    assert.strictEqual(Engine.rollMove(s), s, "returns the same state object");
    assert.strictEqual(s.roll, roll); assert.strictEqual(s.phase, "choose");
    assert.strictEqual(s.lastEvent.type, "rolled"); assert.strictEqual(s.lastEvent.roll, roll);
    assert.ok(s.destinations.length > 0);
    checkDestinations("gc", roll, s.destinations);
  });
});

test("roll 1 from Grand Central gives exactly its five neighbours", function () {
  var s = Engine.rollMove(game(2, dice(1)));
  assert.deepStrictEqual(s.destinations.map(function (d) { return d.station; }).sort(),
    ["bryant", "lex51", "park33", "tsq", "vernon"]);
  s.destinations.forEach(function (d) {
    assert.deepStrictEqual(d.path, [d.station]); assert.strictEqual(d.museum, null); assert.strictEqual(d.stoppedEarly, false);
  });
});

test("enumeration matches the reference from every station for every roll", function () {
  Object.keys(NB).forEach(function (start) {
    for (var roll = 1; roll <= 6; roll++) {
      var dests = Engine.destinationsFrom(DATA, start, roll);
      assert.ok(dests.length > 0, "some move exists from " + start + " with roll " + roll);
      checkDestinations(start, roll, dests);
    }
  });
});

test("exact landing: the Frick needs a 3 from Grand Central; passing through collects nothing", function () {
  var s = Engine.rollMove(game(2, dice(3)));
  var d = s.destinations[destIndex(s, "lex68")];
  assert.deepStrictEqual(d.path, ["lex51", "lex59", "lex68"]);
  assert.strictEqual(d.museum, "FRK"); assert.strictEqual(d.stoppedEarly, false);

  // A 4 passes through the Frick and ends on the Met: only the Met is offered.
  var s4 = Engine.rollMove(game(2, dice(4)));
  var met = s4.destinations[destIndex(s4, "lex77")];
  assert.ok(met.path.indexOf("lex68") !== -1);
  assert.strictEqual(met.museum, "MET");
  assert.ok(!s4.destinations.some(function (x) { return x.station === "lex68"; }), "no way to end on the Frick with a 4");
  Engine.chooseMove(s4, destIndex(s4, "lex77"));
  assert.strictEqual(s4.phase, "collect");
  assert.strictEqual(s4.stock.FRK.length, 6, "nothing taken from the museum passed through");

  // A 2 ends short of it on a plain station: turn passes, nothing collected.
  var s2 = Engine.rollMove(game(2, dice(2)));
  Engine.chooseMove(s2, destIndex(s2, "lex59"));
  assert.strictEqual(s2.phase, "roll"); assert.strictEqual(s2.current, 1);
  assert.strictEqual(heldTotal(s2), 0);
});

test("dead end early stop: a 6 from Grand Central stops at Hudson Yards after 2 stops", function () {
  var s = Engine.rollMove(game(2, dice(6)));
  var d = s.destinations[destIndex(s, "hy")];
  assert.deepStrictEqual(d.path, ["tsq", "hy"]);
  assert.strictEqual(d.stoppedEarly, true); assert.strictEqual(d.museum, "INT");
  Engine.chooseMove(s, destIndex(s, "hy"));
  assert.strictEqual(s.players[0].station, "hy"); assert.strictEqual(s.phase, "collect");
});

test("dead end: exact arrival is not an early stop, and every big enough roll reaches it", function () {
  var two = Engine.destinationsFrom(DATA, "gc", 2).filter(function (d) { return d.station === "hy"; })[0];
  assert.ok(two); assert.strictEqual(two.stoppedEarly, false);
  assert.ok(!Engine.destinationsFrom(DATA, "gc", 1).some(function (d) { return d.station === "hy"; }));
  for (var r = 2; r <= 6; r++) {
    var d = Engine.destinationsFrom(DATA, "gc", r).filter(function (x) { return x.station === "hy"; })[0];
    assert.ok(d, "roll " + r + " reaches Hudson Yards");
    assert.deepStrictEqual(d.path, ["tsq", "hy"], "shortest path kept");
  }
});

test("leaving a dead end: only one way out, and never back onto the start", function () {
  for (var r = 1; r <= 6; r++) {
    Engine.destinationsFrom(DATA, "hy", r).forEach(function (d) {
      assert.strictEqual(d.path[0], "tsq");
      assert.ok(d.path.indexOf("hy") === -1);
    });
  }
});

test("no revisiting: loops through the start are not offered, but the next turn may go back", function () {
  // gc, tsq, bryant form a triangle; a 3 must not come back to gc.
  assert.ok(!Engine.destinationsFrom(DATA, "gc", 3).some(function (d) { return d.station === "gc"; }));
  var s = game(1, dice(1, 1));
  Engine.rollMove(s); Engine.chooseMove(s, destIndex(s, "lex51"));
  assert.strictEqual(s.players[0].station, "lex51");
  Engine.rollMove(s);
  Engine.chooseMove(s, destIndex(s, "gc"));           // doubling back is fine on a new turn
  assert.strictEqual(s.players[0].station, "gc");
});

test("chooseMove: moves the player, records the event, clears destinations", function () {
  var s = Engine.rollMove(game(2, dice(1)));
  var i = destIndex(s, "vernon");
  assert.strictEqual(Engine.chooseMove(s, i), s);
  assert.strictEqual(s.players[0].station, "vernon"); assert.strictEqual(s.players[1].station, "gc");
  assert.strictEqual(s.lastEvent.type, "moved"); assert.strictEqual(s.lastEvent.player, 0);
  assert.strictEqual(s.lastEvent.station, "vernon"); assert.strictEqual(s.lastEvent.museum, null);
  assert.deepStrictEqual(s.destinations, []);
  assert.strictEqual(s.current, 1); assert.strictEqual(s.phase, "roll"); assert.strictEqual(s.round, 1);
});

// ---------- collecting ----------
test("land and collect: takes the rolled number at random from that museum only", function () {
  var s = game(2, script([die(3), die(4), 0, 0.99, 0.5, 0]));
  Engine.rollMove(s); Engine.chooseMove(s, destIndex(s, "lex68"));
  assert.strictEqual(s.phase, "collect"); assert.strictEqual(s.current, 0);
  assert.deepStrictEqual(Engine.turnOptions(s), { canMove: false, canCollect: false });
  var before = s.stock.FRK.map(function (t) { return t.name; });
  collectAll(s);
  assert.strictEqual(s.rng.left(), 0, "one rng call per die and per pick");
  var got = s.players[0].treasures;
  assert.strictEqual(got.length, 4); assert.strictEqual(s.stock.FRK.length, 2);
  // picks with rng 0, 0.99, 0.5, 0 from [0..5] : index 0, last of 5, middle of 4, first of 3
  assert.deepStrictEqual(got.map(function (t) { return t.name; }), [before[0], before[5], before[3], before[1]]);
  got.forEach(function (t) {
    assert.deepStrictEqual(Object.keys(t).sort(), ["museum", "name", "note"]);
    assert.strictEqual(t.museum, "FRK"); assert.ok(t.note.length > 0);
  });
  assert.strictEqual(s.lastEvent.type, "collected"); assert.strictEqual(s.lastEvent.player, 0);
  assert.strictEqual(s.lastEvent.roll, 4); assert.strictEqual(s.lastEvent.museum, "FRK");
  assert.strictEqual(s.lastEvent.station, "lex68"); assert.deepStrictEqual(s.lastEvent.treasures, got);
  assert.strictEqual(s.roll, 4);
  assert.strictEqual(s.current, 1); assert.strictEqual(s.phase, "roll");
  assert.strictEqual(stockTotal(s) + heldTotal(s), TOTAL);
});

test("choosing treasures: a roll below the stock opens a pick phase and the player names what to take", function () {
  var s = game(2, dice(3, 2));
  Engine.rollMove(s); Engine.chooseMove(s, destIndex(s, "lex68"));
  var names = s.stock.FRK.map(function (t) { return t.name; });
  Engine.rollCollect(s);
  assert.strictEqual(s.phase, "pick"); assert.deepStrictEqual(s.pick, { museum: "FRK", allowance: 2 });
  assert.strictEqual(s.current, 0); assert.strictEqual(s.lastEvent.type, "rolledCollect");
  assert.throws(function () { Engine.chooseTreasures(s, []); }, /exactly 2/);
  assert.throws(function () { Engine.chooseTreasures(s, [names[0], names[1], names[2]]); }, /exactly 2/);
  assert.throws(function () { Engine.chooseTreasures(s, [names[0], names[0]]); }, /named twice/);
  assert.throws(function () { Engine.chooseTreasures(s, ["Not a treasure", names[0]]); }, /not available/);
  assert.throws(function () { Engine.rollMove(s); }, /phase/);
  assert.strictEqual(s.stock.FRK.length, 6, "failed picks change nothing");
  Engine.chooseTreasures(s, [names[4], names[1]]);
  assert.deepStrictEqual(s.players[0].treasures.map(function (t) { return t.name; }), [names[4], names[1]]);
  assert.deepStrictEqual(s.stock.FRK.map(function (t) { return t.name; }), [names[0], names[2], names[3], names[5]]);
  assert.strictEqual(s.pick, null); assert.strictEqual(s.phase, "roll"); assert.strictEqual(s.current, 1);
  assert.strictEqual(s.lastEvent.type, "collected"); assert.strictEqual(s.lastEvent.roll, 2);
});

test("choosing treasures: the whole roll must be used; a roll that covers the stock takes all with no pick phase", function () {
  var s = game(2, dice(3, 5));
  Engine.rollMove(s); Engine.chooseMove(s, destIndex(s, "lex68"));
  Engine.rollCollect(s);
  assert.throws(function () { Engine.chooseTreasures(s, [s.stock.FRK[0].name]); }, /exactly 5/);
  assert.throws(function () { Engine.chooseTreasures(s, s.stock.FRK.map(function (t) { return t.name; })); }, /exactly 5/);
  assert.strictEqual(s.phase, "pick"); assert.strictEqual(s.players[0].treasures.length, 0);
  Engine.chooseTreasures(s, s.stock.FRK.slice(0, 5).map(function (t) { return t.name; }));
  assert.strictEqual(s.players[0].treasures.length, 5); assert.strictEqual(s.stock.FRK.length, 1);
  var s2 = game(2, dice(3, 6));
  Engine.rollMove(s2); Engine.chooseMove(s2, destIndex(s2, "lex68"));
  Engine.rollCollect(s2);
  assert.strictEqual(s2.phase, "roll"); assert.strictEqual(s2.players[0].treasures.length, 6);
  assert.throws(function () { Engine.chooseTreasures(s2, ["x"]); }, /phase/);
});

test("skipTurn passes the turn from any phase and forfeits an open choice", function () {
  var s = game(3, dice(3, 2));
  Engine.skipTurn(s);
  assert.strictEqual(s.current, 1); assert.strictEqual(s.lastEvent.type, "skipped"); assert.strictEqual(s.lastEvent.player, 0);
  Engine.rollMove(s); assert.strictEqual(s.phase, "choose");
  Engine.skipTurn(s);
  assert.strictEqual(s.current, 2); assert.strictEqual(s.phase, "roll"); assert.deepStrictEqual(s.destinations, []);
  var p = game(2, dice(3, 2));
  Engine.rollMove(p); Engine.chooseMove(p, destIndex(p, "lex68")); Engine.rollCollect(p);
  assert.strictEqual(p.phase, "pick");
  Engine.skipTurn(p);
  assert.strictEqual(p.pick, null); assert.strictEqual(p.players[0].treasures.length, 0); assert.strictEqual(p.stock.FRK.length, 6);
  assert.strictEqual(p.current, 1);
});

test("leaveGame returns treasures, the player is passed over, and the last one standing wins", function () {
  var s = game(3, dice(3, 6));
  Engine.rollMove(s); Engine.chooseMove(s, destIndex(s, "lex68")); Engine.rollCollect(s);
  assert.strictEqual(s.players[0].treasures.length, 6); assert.strictEqual(s.stock.FRK.length, 0);
  assert.strictEqual(s.current, 1);
  Engine.leaveGame(s, 0);                       // not their turn: nothing else moves
  assert.strictEqual(s.players[0].left, true); assert.strictEqual(s.players[0].treasures.length, 0);
  assert.strictEqual(s.stock.FRK.length, 6); assert.strictEqual(s.current, 1); assert.strictEqual(s.phase, "roll");
  assert.strictEqual(s.lastEvent.type, "left"); assert.strictEqual(s.lastEvent.treasures.length, 6);
  assert.throws(function () { Engine.leaveGame(s, 0); }, /already left/);
  Engine.skipTurn(s); assert.strictEqual(s.current, 2);
  Engine.skipTurn(s);                           // wraps past the player who left
  assert.strictEqual(s.current, 1); assert.strictEqual(s.round, 2);
  Engine.leaveGame(s, 1);                       // only one player remains
  assert.strictEqual(s.phase, "over"); assert.deepStrictEqual(s.winners, [2]);
  var total = 0; Object.keys(s.stock).forEach(function (k) { total += s.stock[k].length; });
  assert.strictEqual(total, 126);
});

test("leaveGame on your own turn passes the turn", function () {
  var s = game(3, dice(4));
  Engine.rollMove(s);
  Engine.leaveGame(s, 0);
  assert.strictEqual(s.current, 1); assert.strictEqual(s.phase, "roll"); assert.deepStrictEqual(s.destinations, []);
});

test("collection capped by stock: a 6 on a museum with 2 left takes 2", function () {
  var s = game(2, dice(3, 6));
  s.stock.FRK.splice(0, 4);
  Engine.rollMove(s); Engine.chooseMove(s, destIndex(s, "lex68"));
  collectAll(s);
  assert.strictEqual(s.players[0].treasures.length, 2); assert.strictEqual(s.stock.FRK.length, 0);
  assert.strictEqual(s.lastEvent.treasures.length, 2); assert.strictEqual(s.lastEvent.roll, 6);
});

test("landing on an emptied museum: no collect phase, the turn passes", function () {
  var s = game(2, dice(3));
  s.stock.FRK.length = 0;
  Engine.rollMove(s);
  assert.strictEqual(s.destinations[destIndex(s, "lex68")].museum, "FRK", "museum code is still reported");
  Engine.chooseMove(s, destIndex(s, "lex68"));
  assert.strictEqual(s.phase, "roll"); assert.strictEqual(s.current, 1);
  assert.throws(function () { collectAll(s); }, /museum/);
});

test("stay and collect: starting a turn on a stocked museum allows rollCollect instead of moving", function () {
  var s = game(2, script([die(3), die(1), 0, die(1), die(2), 0, 0]));   // 0s are the random picks
  Engine.rollMove(s); Engine.chooseMove(s, destIndex(s, "lex68")); collectAll(s);   // P1 takes 1
  assert.deepStrictEqual(Engine.turnOptions(s), { canMove: true, canCollect: false });        // P2 at gc
  Engine.rollMove(s); Engine.chooseMove(s, destIndex(s, "tsq"));
  assert.strictEqual(s.current, 0); assert.strictEqual(s.round, 2);
  assert.deepStrictEqual(Engine.turnOptions(s), { canMove: true, canCollect: true });
  collectAll(s);                                                                      // stay, take 2
  assert.strictEqual(s.players[0].station, "lex68");
  assert.strictEqual(s.players[0].treasures.length, 3); assert.strictEqual(s.stock.FRK.length, 3);
  assert.strictEqual(s.current, 1); assert.strictEqual(s.phase, "roll");
});

test("stay and collect is refused once the museum is empty; moving is still allowed", function () {
  var s = game(1, script([die(3), die(6), 0, 0, 0, 0, 0, 0, die(2)]));
  Engine.rollMove(s); Engine.chooseMove(s, destIndex(s, "lex68")); collectAll(s);
  assert.strictEqual(s.stock.FRK.length, 0);
  assert.deepStrictEqual(Engine.turnOptions(s), { canMove: true, canCollect: false });
  assert.throws(function () { collectAll(s); }, /museum/);
  Engine.rollMove(s);
  assert.strictEqual(s.phase, "choose");
});

// ---------- invalid calls ----------
test("invalid calls throw clear errors and leave the state alone", function () {
  var s = game(2, dice(1, 3));
  assert.throws(function () { Engine.chooseMove(s, 0); }, /chooseMove.*phase/);
  assert.throws(function () { collectAll(s); }, /museum/);
  Engine.rollMove(s);
  assert.throws(function () { Engine.rollMove(s); }, /rollMove.*phase/);
  assert.throws(function () { collectAll(s); }, /rollCollect.*phase/);
  [-1, s.destinations.length, 1.5, "0", null, undefined, NaN].forEach(function (bad) {
    assert.throws(function () { Engine.chooseMove(s, bad); }, /index/);
  });
  assert.strictEqual(s.phase, "choose"); assert.strictEqual(s.players[0].station, "gc");
  Engine.chooseMove(s, 0);
  Engine.rollMove(s); Engine.chooseMove(s, destIndex(s, "lex68"));
  assert.strictEqual(s.phase, "collect");
  assert.throws(function () { Engine.rollMove(s); }, /phase/);
  assert.throws(function () { Engine.chooseMove(s, 0); }, /phase/);
});

// ---------- rounds and endings ----------
test("round counting: the round goes up when play wraps back to the first player", function () {
  var s = game(3, script([], die(1)), 5);
  var seen = [];
  for (var t = 0; t < 7; t++) {
    seen.push(s.round + ":" + s.current);
    Engine.rollMove(s); Engine.chooseMove(s, destIndex(s, s.players[s.current].station === "gc" ? "vernon" : "gc"));
  }
  assert.deepStrictEqual(seen, ["1:0", "1:1", "1:2", "2:0", "2:1", "2:2", "3:0"]);
  assert.strictEqual(s.phase, "roll"); assert.strictEqual(s.winners, null);
});

test("end by rounds: over right after the last player's turn in the last round", function () {
  var s = game(2, script([], die(1)), 2);
  for (var t = 0; t < 3; t++) { Engine.rollMove(s); Engine.chooseMove(s, 0); }
  assert.strictEqual(s.phase, "roll"); assert.strictEqual(s.round, 2); assert.strictEqual(s.current, 1);
  Engine.rollMove(s); Engine.chooseMove(s, 0);
  assert.strictEqual(s.phase, "over"); assert.strictEqual(s.round, 2, "round never exceeds maxRounds");
  assert.strictEqual(s.lastEvent.type, "over");
  assert.strictEqual(s.lastEvent.previous.type, "moved");
  assert.deepStrictEqual(s.winners, [0, 1], "nobody collected: everyone ties");
  assert.deepStrictEqual(Engine.turnOptions(s), { canMove: false, canCollect: false });
  assert.throws(function () { Engine.rollMove(s); }, /phase/);
  assert.throws(function () { collectAll(s); }, /phase/);
  assert.throws(function () { Engine.chooseMove(s, 0); }, /phase/);
});

test("end by rounds: a single round game with a collection on the last turn", function () {
  var s = game(2, dice(1, 3, 2), 1);
  Engine.rollMove(s); Engine.chooseMove(s, destIndex(s, "tsq"));
  Engine.rollMove(s); Engine.chooseMove(s, destIndex(s, "lex68"));
  assert.strictEqual(s.phase, "collect", "the last player still gets to collect");
  collectAll(s);
  assert.strictEqual(s.phase, "over"); assert.deepStrictEqual(s.winners, [1]);
  assert.strictEqual(s.lastEvent.type, "over");
  assert.strictEqual(s.lastEvent.treasures.length, 2, "the final haul is still on the over event");
  assert.strictEqual(s.lastEvent.museum, "FRK"); assert.strictEqual(s.lastEvent.previous.type, "collected");
});

test("end by empty stock: over immediately after the collection that takes the last treasure", function () {
  var s = game(3, dice(3, 5), 30);
  Object.keys(s.stock).forEach(function (k) {
    var taken = s.stock[k].splice(0, k === "FRK" ? 4 : 6);
    taken.forEach(function (t) { s.players[1].treasures.push({ museum: k, name: t.name, note: t.note }); });
  });
  assert.strictEqual(stockTotal(s), 2);
  Engine.rollMove(s); Engine.chooseMove(s, destIndex(s, "lex68"));
  assert.strictEqual(s.phase, "collect");
  collectAll(s);
  assert.strictEqual(stockTotal(s), 0);
  assert.strictEqual(s.phase, "over"); assert.strictEqual(s.round, 1); assert.strictEqual(s.current, 0, "no turn was passed");
  assert.deepStrictEqual(s.winners, [1]);
  assert.strictEqual(s.lastEvent.type, "over"); assert.strictEqual(s.lastEvent.treasures.length, 2);
  assert.strictEqual(heldTotal(s), TOTAL);
});

test("ties share the win; standings sorted by count descending", function () {
  var s = game(4, script([], die(1)), 1);
  function give(p, n) { for (var i = 0; i < n; i++) { s.players[p].treasures.push({ museum: "X", name: "t" + i, note: "" }); } }
  give(0, 2); give(1, 5); give(2, 1); give(3, 5);
  for (var t = 0; t < 4; t++) { Engine.rollMove(s); Engine.chooseMove(s, 0); }
  assert.strictEqual(s.phase, "over");
  assert.deepStrictEqual(s.winners, [1, 3]);
  var table = Engine.standings(s);
  assert.deepStrictEqual(table.map(function (r) { return r.id; }), [1, 3, 0, 2]);
  assert.deepStrictEqual(table.map(function (r) { return r.count; }), [5, 5, 2, 1]);
  assert.deepStrictEqual(table[0], { id: 1, name: "P2", color: "#000001", count: 5 });
});

test("single clear winner", function () {
  var s = game(3, dice(1, 3, 6, 1), 1);
  Engine.rollMove(s); Engine.chooseMove(s, 0);
  Engine.rollMove(s); Engine.chooseMove(s, destIndex(s, "lex68")); collectAll(s);
  Engine.rollMove(s); Engine.chooseMove(s, 0);
  assert.strictEqual(s.phase, "over"); assert.deepStrictEqual(s.winners, [1]);
  assert.strictEqual(Engine.standings(s)[0].count, 6);
});

test("default rng is Math.random and a full game still works", function () {
  var s = Engine.createGame(DATA, { players: people(2), rounds: 3 });
  var guard = 0;
  while (s.phase !== "over") {
    assert.ok(++guard < 100);
    if (s.phase === "roll") { Engine.rollMove(s); }
    else if (s.phase === "choose") { Engine.chooseMove(s, 0); }
    else { collectAll(s); }
  }
  assert.strictEqual(stockTotal(s) + heldTotal(s), TOTAL);
});

test("loads as a browser script: sets window.Engine", function () {
  var vm = require("vm");
  var sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "engine.js"), "utf8"), sandbox);
  ["createGame", "turnOptions", "rollMove", "chooseMove", "rollCollect", "standings", "neighbours"].forEach(function (k) {
    assert.strictEqual(typeof sandbox.window.Engine[k], "function", k);
  });
});

// ---------- soak ----------
test("soak: 200 random full games keep every invariant", function () {
  var rand = mulberry32(20261130);
  var endedByRounds = 0, endedByStock = 0;
  for (var g = 0; g < 200; g++) {
    var n = 2 + Math.floor(rand() * 5);
    var rounds = [1, 5, 30, 30, 400][g % 5];
    var s = Engine.createGame(DATA, { players: people(n), rounds: rounds, rng: mulberry32(1000 + g) });
    var steps = 0, limit = rounds * n * 3 + 10, turns = 0;
    while (s.phase !== "over") {
      assert.ok(++steps <= limit, "game " + g + " terminates");
      var who = s.current, round = s.round;
      if (s.phase === "roll") {
        var opt = Engine.turnOptions(s);
        assert.strictEqual(opt.canMove, true);
        if (opt.canCollect && rand() < 0.5) { collectAll(s); }
        else {
          Engine.rollMove(s);
          assert.ok(s.roll >= 1 && s.roll <= 6);
          if (s.phase === "choose") { assert.ok(s.destinations.length > 0); continue; }
        }
      } else if (s.phase === "choose") {
        var pick = Math.floor(rand() * s.destinations.length);
        var target = s.destinations[pick].station;
        Engine.chooseMove(s, pick);
        assert.strictEqual(s.players[who].station, target);
        if (s.phase === "collect") { assert.strictEqual(s.current, who); continue; }
      } else {
        assert.strictEqual(s.phase, "collect");
        var held = s.players[who].treasures.length;
        collectAll(s);
        assert.ok(s.players[who].treasures.length > held, "a collection always yields something");
      }
      // a turn has just ended
      turns++;
      if (s.phase !== "over") {
        assert.strictEqual(s.phase, "roll");
        assert.strictEqual(s.current, (who + 1) % n);
        assert.strictEqual(s.round, who + 1 === n ? round + 1 : round);
        assert.strictEqual(s.winners, null);
      }
      assert.ok(s.round >= 1 && s.round <= s.maxRounds);
      assert.strictEqual(stockTotal(s) + heldTotal(s), TOTAL, "treasures conserved");
      s.players.forEach(function (p) { assert.ok(NB[p.station], "valid station " + p.station); });
      Object.keys(s.stock).forEach(function (k) { assert.ok(s.stock[k].length <= 6); });
    }
    assert.strictEqual(s.lastEvent.type, "over");
    assert.strictEqual(stockTotal(s) + heldTotal(s), TOTAL);
    var names = {};
    s.players.forEach(function (p) { p.treasures.forEach(function (t) {
      var key = t.museum + "|" + t.name; assert.ok(!names[key], "no treasure handed out twice"); names[key] = true;
    }); });
    var top = Math.max.apply(null, s.players.map(function (p) { return p.treasures.length; }));
    assert.deepStrictEqual(s.winners, s.players.filter(function (p) { return p.treasures.length === top; }).map(function (p) { return p.id; }));
    assert.strictEqual(Engine.standings(s)[0].count, top);
    if (stockTotal(s) === 0) { endedByStock++; }
    else { endedByRounds++; assert.strictEqual(turns, rounds * n, "every player had every turn"); assert.strictEqual(s.round, rounds); }
  }
  assert.ok(endedByRounds > 0 && endedByStock > 0, "both endings seen (rounds " + endedByRounds + ", stock " + endedByStock + ")");
});

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);

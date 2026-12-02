/* Museum game engine: pure rules logic, no DOM.
 * Browser: window.Engine. Node: module.exports. See CONTRACT.md. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (root) { root.Engine = api; }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : null), function () {
  "use strict";

  var DEFAULT_COLORS = ["#EE352E", "#0039A6", "#00933C", "#FF6319", "#B933AD", "#996633"];

  function fail(message) { throw new Error("Engine: " + message); }

  // { stationId: [stationId...] } undirected, from adjacent stops on every line.
  // Order is deterministic: lines in data order, each line walked start to end.
  function neighbours(data) {
    var map = {}, seen = {};
    var i, j;
    for (i = 0; i < data.stations.length; i++) {
      map[data.stations[i].id] = [];
      seen[data.stations[i].id] = {};
    }
    function link(a, b) {
      if (!map[a]) { map[a] = []; seen[a] = {}; }
      if (a === b || seen[a][b]) { return; }
      seen[a][b] = true;
      map[a].push(b);
    }
    for (i = 0; i < data.lines.length; i++) {
      var stops = data.lines[i].stops;
      for (j = 0; j + 1 < stops.length; j++) {
        link(stops[j], stops[j + 1]);
        link(stops[j + 1], stops[j]);
      }
    }
    return map;
  }

  // Cached lookups per data object (kept off the state so state stays plain JSON).
  var cacheData = null, cacheValue = null;
  function lookups(data) {
    if (cacheData === data) { return cacheValue; }
    var museumAt = {}, museumByCode = {}, i;
    for (i = 0; i < data.museums.length; i++) {
      museumAt[data.museums[i].station] = data.museums[i].code;
      museumByCode[data.museums[i].code] = data.museums[i];
    }
    cacheData = data;
    cacheValue = { nb: neighbours(data), museumAt: museumAt, museumByCode: museumByCode };
    return cacheValue;
  }

  function rollDie(state) {
    var r = state.rng();
    var v = 1 + Math.floor(r * 6);
    if (!(v >= 1)) { v = 1; }
    if (v > 6) { v = 6; }
    return v;
  }

  function pickIndex(state, n) {
    var k = Math.floor(state.rng() * n);
    if (!(k >= 0)) { k = 0; }
    if (k >= n) { k = n - 1; }
    return k;
  }

  function stockedMuseumAt(state, station) {
    var code = lookups(state.data).museumAt[station];
    if (code && state.stock[code] && state.stock[code].length > 0) { return code; }
    return null;
  }

  function totalStock(state) {
    var n = 0, code;
    for (code in state.stock) {
      if (Object.prototype.hasOwnProperty.call(state.stock, code)) { n += state.stock[code].length; }
    }
    return n;
  }

  // Every simple path of exactly `roll` edges from `start`; a path that reaches a
  // dead end (exactly one neighbour) earlier stops there. Deduplicated by end
  // station, keeping the shortest path (first found on a tie).
  // A move must take a shortest route to wherever it ends: the player lands on a
  // station exactly `roll` stops away, or on a dead end station that is closer than
  // the roll (the line ran out). Looping round to reach a nearer station is not allowed.
  function destinationsFrom(data, start, roll) {
    var L = lookups(data);
    var nb = L.nb;
    var found = [];
    if (!(roll >= 1)) { return found; }
    var dist = {}, prev = {}, order = [start], i, j;
    dist[start] = 0;
    for (i = 0; i < order.length; i++) {
      var at = order[i];
      if (dist[at] >= roll) { continue; }
      var list = nb[at] || [];
      for (j = 0; j < list.length; j++) {
        var next = list[j];
        if (dist[next] === undefined) { dist[next] = dist[at] + 1; prev[next] = at; order.push(next); }
      }
    }
    for (i = 1; i < order.length; i++) {
      var end = order[i];
      var deadEnd = (nb[end] || []).length === 1;
      if (dist[end] === roll || deadEnd) {
        var path = [], k = end;
        while (k !== start) { path.unshift(k); k = prev[k]; }
        found.push({
          station: end,
          path: path,
          museum: L.museumAt[end] || null,
          stoppedEarly: path.length < roll
        });
      }
    }
    return found;
  }

  function finish(state, previous) {
    var best = -1, winners = [], i;
    for (i = 0; i < state.players.length; i++) {
      if (state.players[i].left) { continue; }
      var c = state.players[i].treasures.length;
      if (c > best) { best = c; winners = [state.players[i].id]; }
      else if (c === best) { winners.push(state.players[i].id); }
    }
    state.phase = "over";
    state.winners = winners;
    state.destinations = [];
    state.lastEvent = {
      type: "over",
      player: previous ? previous.player : state.players[state.current].id,
      roll: previous ? previous.roll : null,
      station: previous ? previous.station : null,
      museum: previous ? previous.museum : null,
      treasures: previous ? previous.treasures : [],
      previous: previous || null
    };
    return state;
  }

  // Ends the current turn. `event` is the event that describes what just happened;
  // it stays as lastEvent unless the game ends (then it is kept as lastEvent.previous).
  function activeCount(state) {
    var n = 0;
    for (var i = 0; i < state.players.length; i++) { if (!state.players[i].left) { n++; } }
    return n;
  }

  // Players who have left the game are passed over.
  function passTurn(state, event) {
    state.lastEvent = event;
    state.destinations = [];
    state.pick = null;
    if (totalStock(state) === 0 || activeCount(state) === 0) { return finish(state, event); }
    var next = state.current, guard = 0;
    do {
      next += 1;
      if (next >= state.players.length) {
        if (state.round + 1 > state.maxRounds) { return finish(state, event); }
        next = 0;
        state.round += 1;
      }
      guard += 1;
    } while (state.players[next].left && guard <= state.players.length * 2);
    state.current = next;
    state.phase = "roll";
    return state;
  }

  // The current player's turn is given up (used when a player runs out of time).
  function skipTurn(state) {
    if (state.phase === "over") { fail("skipTurn is not valid once the game is over"); }
    var me = state.players[state.current];
    return passTurn(state, { type: "skipped", player: me.id, roll: null, station: me.station, museum: null, treasures: [] });
  }

  // A player leaves for good: their treasures go back to the museums they came from.
  function leaveGame(state, playerId) {
    if (state.phase === "over") { fail("leaveGame is not valid once the game is over"); }
    var who = null, i;
    for (i = 0; i < state.players.length; i++) { if (state.players[i].id === playerId) { who = state.players[i]; } }
    if (!who) { fail("leaveGame: no player with id " + playerId); }
    if (who.left) { fail("leaveGame: that player has already left"); }
    var returned = who.treasures;
    for (i = 0; i < returned.length; i++) {
      state.stock[returned[i].museum].push({ name: returned[i].name, note: returned[i].note });
    }
    who.treasures = [];
    who.left = true;
    var event = { type: "left", player: who.id, roll: null, station: who.station, museum: null, treasures: returned };
    if (activeCount(state) < 2) { state.destinations = []; state.pick = null; return finish(state, event); }
    if (state.players[state.current].id === who.id) { return passTurn(state, event); }
    state.lastEvent = event;
    return state;
  }

  function createGame(data, options) {
    if (!data || !data.stations || !data.lines || !data.museums) { fail("createGame needs the game data"); }
    options = options || {};
    var list = options.players;
    if (!list || !list.length) { fail("createGame needs at least one player"); }
    var L = lookups(data);
    if (!L.nb[data.start]) { fail("start station \"" + data.start + "\" is not in the data"); }
    var rounds = options.rounds;
    if (rounds === undefined || rounds === null) { rounds = data.rules && data.rules.rounds; }
    rounds = Math.floor(Number(rounds));
    if (!(rounds >= 1)) { fail("rounds must be a whole number of 1 or more"); }
    var rng = options.rng || Math.random;
    if (typeof rng !== "function") { fail("rng must be a function"); }

    var players = [], stock = {}, i, j;
    for (i = 0; i < list.length; i++) {
      var p = list[i] || {};
      players.push({
        id: i,
        name: (p.name !== undefined && p.name !== null && String(p.name) !== "") ? String(p.name) : "Player " + (i + 1),
        color: p.color || DEFAULT_COLORS[i % DEFAULT_COLORS.length],
        station: data.start,
        treasures: []
      });
    }
    for (i = 0; i < data.museums.length; i++) {
      var m = data.museums[i], items = [];
      for (j = 0; j < m.treasures.length; j++) {
        items.push({ name: m.treasures[j].name, note: m.treasures[j].note });
      }
      stock[m.code] = items;
    }

    return {
      data: data,
      players: players,
      current: 0,
      round: 1,
      maxRounds: rounds,
      stock: stock,
      phase: "roll",
      roll: null,
      destinations: [],
      lastEvent: { type: "turn", player: 0, roll: null, station: data.start, museum: null, treasures: [] },
      winners: null,
      pick: null,
      rng: rng
    };
  }

  function turnOptions(state) {
    if (!state || state.phase !== "roll") { return { canMove: false, canCollect: false }; }
    var me = state.players[state.current];
    return { canMove: true, canCollect: stockedMuseumAt(state, me.station) !== null };
  }

  function rollMove(state) {
    if (state.phase !== "roll") { fail("rollMove is only valid in phase \"roll\" (phase is \"" + state.phase + "\")"); }
    var me = state.players[state.current];
    var roll = rollDie(state);
    state.roll = roll;
    state.destinations = destinationsFrom(state.data, me.station, roll);
    if (state.destinations.length === 0) {
      return passTurn(state, { type: "turn", player: me.id, roll: roll, station: me.station, museum: null, treasures: [] });
    }
    state.phase = "choose";
    state.lastEvent = { type: "rolled", player: me.id, roll: roll, station: me.station, museum: null, treasures: [] };
    return state;
  }

  function chooseMove(state, i) {
    if (state.phase !== "choose") { fail("chooseMove is only valid in phase \"choose\" (phase is \"" + state.phase + "\")"); }
    if (typeof i !== "number" || Math.floor(i) !== i || i < 0 || i >= state.destinations.length) {
      fail("chooseMove index " + i + " is not one of the " + state.destinations.length + " destinations");
    }
    var me = state.players[state.current];
    var dest = state.destinations[i];
    me.station = dest.station;
    var event = {
      type: "moved", player: me.id, roll: state.roll, station: dest.station,
      museum: dest.museum, treasures: [], path: dest.path.slice(), stoppedEarly: dest.stoppedEarly
    };
    if (stockedMuseumAt(state, dest.station)) {
      state.phase = "collect";
      state.destinations = [];
      state.lastEvent = event;
      return state;
    }
    return passTurn(state, event);
  }

  function rollCollect(state) {
    if (state.phase !== "collect" && state.phase !== "roll") {
      fail("rollCollect is only valid in phase \"collect\" or \"roll\" (phase is \"" + state.phase + "\")");
    }
    var me = state.players[state.current];
    var code = stockedMuseumAt(state, me.station);
    if (!code) { fail("rollCollect needs the current player to stand on a museum that still has treasures"); }
    var roll = rollDie(state);
    var shelf = state.stock[code];
    state.roll = roll;
    if (shelf.length <= roll) {
      // Nothing to choose: the player takes everything that is left.
      return takeTreasures(state, code, roll, null);
    }
    state.phase = "pick";
    state.pick = { museum: code, allowance: roll };
    state.destinations = [];
    state.lastEvent = { type: "rolledCollect", player: me.id, roll: roll, station: me.station, museum: code, treasures: [] };
    return state;
  }

  // Moves treasures from the museum to the current player and ends the turn.
  // names === null means "random picks with rng until `count` are taken".
  function takeTreasures(state, code, count, names) {
    var me = state.players[state.current];
    var shelf = state.stock[code];
    var take = Math.min(count, shelf.length);
    var got = [], k, at;
    for (k = 0; k < take; k++) {
      if (names) {
        at = -1;
        for (var j = 0; j < shelf.length; j++) { if (shelf[j].name === names[k]) { at = j; break; } }
      } else {
        at = pickIndex(state, shelf.length);
      }
      var item = shelf.splice(at, 1)[0];
      me.treasures.push({ museum: code, name: item.name, note: item.note });
      got.push({ museum: code, name: item.name, note: item.note });
    }
    var roll = state.roll;
    state.pick = null;
    return passTurn(state, { type: "collected", player: me.id, roll: roll, station: me.station, museum: code, treasures: got });
  }

  // Phase "pick": the player chooses which treasures to take, by name.
  // Exactly state.pick.allowance distinct treasures still in the museum: the whole
  // roll must be used (the pick phase only happens when the museum holds more than the roll).
  function chooseTreasures(state, names) {
    if (state.phase !== "pick" || !state.pick) { fail("chooseTreasures is only valid in phase \"pick\" (phase is \"" + state.phase + "\")"); }
    if (!Array.isArray(names) || names.length !== state.pick.allowance) {
      fail("chooseTreasures needs exactly " + state.pick.allowance + " treasure names");
    }
    var shelf = state.stock[state.pick.museum], seen = {};
    for (var i = 0; i < names.length; i++) {
      var found = false;
      for (var j = 0; j < shelf.length; j++) { if (shelf[j].name === names[i]) { found = true; break; } }
      if (!found) { fail("chooseTreasures: \"" + names[i] + "\" is not available at this museum"); }
      if (seen[names[i]]) { fail("chooseTreasures: \"" + names[i] + "\" was named twice"); }
      seen[names[i]] = true;
    }
    return takeTreasures(state, state.pick.museum, names.length, names.slice());
  }

  // Phase "pick": take the full allowance at random (a "surprise me" choice).
  function pickRandom(state) {
    if (state.phase !== "pick" || !state.pick) { fail("pickRandom is only valid in phase \"pick\" (phase is \"" + state.phase + "\")"); }
    return takeTreasures(state, state.pick.museum, state.pick.allowance, null);
  }

  function standings(state) {
    var rows = [];
    for (var i = 0; i < state.players.length; i++) {
      var p = state.players[i];
      rows.push({ id: p.id, name: p.name, color: p.color, count: p.treasures.length });
    }
    rows.sort(function (a, b) { return (b.count - a.count) || (a.id - b.id); });
    return rows;
  }

  return {
    createGame: createGame,
    turnOptions: turnOptions,
    rollMove: rollMove,
    chooseMove: chooseMove,
    rollCollect: rollCollect,
    chooseTreasures: chooseTreasures,
    pickRandom: pickRandom,
    skipTurn: skipTurn,
    leaveGame: leaveGame,
    standings: standings,
    neighbours: neighbours,
    destinationsFrom: destinationsFrom
  };
});

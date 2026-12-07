/* map.js : the board for the museum game, drawn as inline SVG.
   Exposes window.MapView (see CONTRACT.md, "File 2: map.js").
   No external assets, no libraries, no network. Works alone: it injects its own CSS. */
(function (root) {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Layout tables (hand placed)                                         */
  /* ------------------------------------------------------------------ */

  var VB = { x: 10, y: 14, w: 1140, h: 1150 };

  // id: [x, y, label side, short label, dx, dy]
  // label side: r, l, a (above), b (below), ar, al, br, bl
  var LAYOUT = {
    // Eighth Avenue and Central Park West (west trunk)
    a190: [192, 64, 'l', '190 St'],
    a168: [192, 112, 'l', '168 St'],
    a145: [192, 160, 'l', '145 St'],
    a125: [192, 208, 'l', '125 St'],
    a110: [192, 256, 'l', '110 St'],
    a96: [192, 304, 'l', '96 St'],
    a81: [192, 352, 'l', '81 St'],
    a72: [192, 400, 'l', '72 St'],
    cc: [192, 448, 'l', 'Columbus Circle'],
    tsq: [240, 640, 'bl', 'Times Sq'],
    penn: [192, 688, 'l', 'Penn Station'],
    e23: [192, 736, 'l', '23 St'],
    e14: [192, 784, 'l', '14 St 8 Av'],
    w4: [376, 832, 'bl', 'West 4 St'],
    canal_w: [376, 880, 'l', 'Canal St'],
    // Lexington Avenue (east trunk)
    yankee: [616, 64, 'r', 'Yankee Stadium'],
    gc149: [568, 112, 'br', '149 St'],
    lex125: [520, 160, 'l', '125 St'],
    lex103: [520, 208, 'l', '103 St'],
    lex96: [520, 256, 'l', '96 St'],
    lex86: [520, 304, 'l', '86 St'],
    lex77: [520, 352, 'l', '77 St'],
    lex68: [520, 400, 'l', '68 St'],
    lex59: [520, 448, 'ar', '59 St'],
    lex51: [520, 544, 'ar', '51 St'],
    gc: [520, 640, 'br', 'Grand Central', 6, 4],
    park33: [520, 688, 'r', '33 St'],
    park23: [520, 736, 'r', '23 St'],
    usq: [472, 784, 'br', 'Union Sq'],
    bleecker: [472, 832, 'ar', 'Bleecker St'],
    canal_e: [472, 880, 'l', 'Canal St'],
    bbch: [472, 928, 'r', 'Brooklyn Bridge'],
    fulton: [472, 976, 'r', 'Fulton St'],
    bowling: [472, 1024, 'ar', 'Bowling Green'],
    // Brooklyn
    boro: [556, 1108, 'b', 'Borough Hall'],
    atlantic: [640, 1108, 'a', 'Atlantic Av'],
    gap: [724, 1108, 'b', 'Grand Army Plaza'],
    epkwy: [808, 1108, 'r', 'Eastern Parkway'],
    // Midtown
    hy: [92, 640, 'a', 'Hudson Yards'],
    bryant: [376, 632, 'ar', 'Bryant Park'],
    sev57: [240, 448, 'a', '57 St'],
    fifth59: [380, 448, 'b', '5 Av 59 St'],
    sev53: [288, 544, 'ar', '7 Av 53 St'],
    fifth53: [404, 544, 'a', '5 Av 53 St'],
    rock: [332, 588, 'r', 'Rockefeller Center', 0, -7],
    herald: [376, 688, 'ar', 'Herald Sq'],
    six14: [376, 784, 'br', '14 St 6 Av'],
    delancey: [592, 832, 'b', 'Delancey St'],
    // Queens
    vernon: [624, 640, 'al', 'Vernon Blvd'],
    courtsq: [672, 592, 'r', 'Court Sq'],
    qbp: [720, 544, 'br', 'Queensboro Plaza', 0, 4],
    a36: [720, 448, 'r', '36 Av'],
    woodside: [800, 544, 'a', 'Woodside'],
    jackson: [888, 544, 'a', 'Jackson Heights'],
    junction: [936, 592, 'r', 'Junction Blvd', 0, -6],
    corona: [984, 640, 'r', '103 St Corona'],
    s111: [1032, 688, 'r', '111 St', 0, -6],
    willets: [1080, 736, 'b', 'Willets Point'],
    // Staten Island
    stgeorge: [400, 1096, 'b', 'St George'],
    snug: [304, 1096, 'l', 'Snug Harbor']
  };

  // Short museum names shown beside the code badge.
  var MUSEUM_SHORT = {
    FRK: 'Frick Collection', MET: 'The Met', GUG: 'Guggenheim', MCNY: 'City of New York',
    MOMA: 'MoMA', INT: 'Intrepid', NYH: 'NY Historical', NAT: 'Natural History',
    CLO: 'Cloisters', WHI: 'Whitney', TEN: 'Tenement Museum', SEA: 'Seaport Museum',
    TRA: 'Transit Museum', BKM: 'Brooklyn Museum', PS1: 'MoMA PS1', MMI: 'Moving Image',
    ARM: 'Armstrong House', QNS: 'Queens Museum', SMH: 'Studio Museum', BXM: 'Bronx Museum',
    SIM: 'Staten Island Museum'
  };

  // Wide interchange drawn as a pill: station id -> [x of first anchor, x of last anchor]
  var PILLS = { tsq: [192, 288] };

  // Explicit routes. Items: 'id' (station at its own position), ['id', x, y] (station, but this
  // line passes at x, y inside the station marker), [x, y] (a bend).
  var ROUTES = {
    green: ['yankee', 'gc149', 'lex125', 'lex103', 'lex96', 'lex86', 'lex77', 'lex68', 'lex59', 'lex51',
      'gc', 'park33', 'park23', 'usq', 'bleecker', 'canal_e', 'bbch', 'fulton', 'bowling', 'boro'],
    red: ['boro', 'atlantic', 'gap', 'epkwy'],
    shuttle: [['gc', 520, 648], ['tsq', 288, 648]],
    purple: ['hy', ['tsq', 240, 640], [288, 640], [296, 632], 'bryant', [512, 632], 'gc', 'vernon',
      'courtsq', 'qbp', 'woodside', 'jackson', 'junction', 'corona', 's111', 'willets'],
    blue: ['a190', 'a168', 'a145', 'a125', 'a110', 'a96', 'a81', 'a72', 'cc', ['tsq', 192, 640],
      'penn', 'e23', 'e14', [240, 832], 'w4', 'canal_w', 'fulton'],
    crosstown: ['courtsq', [624, 544], 'lex51', 'fifth53', 'sev53', ['tsq', 288, 640]],
    orange: ['cc', 'sev53', 'rock', 'bryant', 'herald', 'six14', 'w4', 'bleecker', 'delancey'],
    concourse: ['a145', [288, 64], 'yankee'],
    ferry: ['bowling', 'stgeorge', 'snug'],
    grey: ['e14', 'six14', 'usq'],
    yellow: ['a36', 'qbp', [624, 448], 'lex59', 'fifth59', 'sev57', ['tsq', 240, 640], [288, 688],
      'herald', 'usq']
  };

  // Land, as rounded polygons (the round comes from a fat stroke in the same color).
  var LAND = [
    // Manhattan
    [[40, 40], [424, 40], [540, 156], [546, 770], [640, 802], [640, 872], [505, 1050], [440, 1050], [330, 1020], [40, 842]],
    // The Bronx
    [[312, -150], [312, -3000], [4000, -3000], [4000, 150], [588, 150], [462, 0]],
    // Queens and Brooklyn
    [[604, 196], [4000, 196], [4000, 4000], [504, 4000], [504, 1088], [684, 892], [684, 806], [604, 772]],
    // Staten Island
    [[128, 1078], [436, 1078], [452, 1120], [420, 1240], [420, 4000], [128, 4000]]
  ];
  var PARK = { x: 228, y: 250, w: 152, h: 166 };
  var PLACE_NAMES = [
    { t: 'MANHATTAN', x: 122, y: 548 },
    { t: 'THE BRONX', x: 900, y: 96 },
    { t: 'QUEENS', x: 930, y: 400 },
    { t: 'BROOKLYN', x: 900, y: 980 },
    { t: 'STATEN ISLAND', x: 250, y: 1146 },
    { t: 'CENTRAL PARK', x: 304, y: 337, park: true }
  ];
  var START_TAG = { x: 460, y: 607, w: 38, h: 14 };

  var LABEL_SIZE = 12;
  var LINE_H = 13;

  /* ------------------------------------------------------------------ */
  /* Pure model (shared by the renderer and the Node overlap check)      */
  /* ------------------------------------------------------------------ */

  // Rough Helvetica advance widths (in em), so that label boxes can be estimated without a browser.
  function estWidth(text, bold, size) {
    var em = 0, i, c;
    for (i = 0; i < text.length; i++) {
      c = text.charAt(i);
      if (c === ' ') em += 0.28;
      else if ('iljI.,:;\'|'.indexOf(c) >= 0) em += 0.26;
      else if ('ftr()'.indexOf(c) >= 0) em += 0.32;
      else if ('mMW'.indexOf(c) >= 0) em += 0.86;
      else if (c === 'w') em += 0.72;
      else if (c >= '0' && c <= '9') em += 0.556;
      else if (c >= 'A' && c <= 'Z') em += 0.7;
      else em += 0.545;
    }
    return em * size * (bold ? 1.17 : 1.1);
  }

  function buildModel(data, measure) {
    measure = measure || estWidth;
    var nodes = {}, museumAt = {}, lineCount = {}, order = [];
    (data.museums || []).forEach(function (m) { museumAt[m.station] = m; });
    (data.lines || []).forEach(function (l) {
      l.stops.forEach(function (s) { lineCount[s] = (lineCount[s] || 0) + 1; });
    });
    var spare = 0;
    (data.stations || []).forEach(function (s) {
      var L = LAYOUT[s.id];
      if (!L) { L = [60 + 46 * (spare++), VB.y + VB.h - 30, 'a', s.name]; }
      var museum = museumAt[s.id] || null;
      var n = {
        id: s.id, name: s.name, x: L[0], y: L[1], mode: L[2], label: L[3],
        dx: L[4] || 0, dy: L[5] || 0, museum: museum,
        transfer: (lineCount[s.id] || 0) > 1, start: s.id === data.start, pill: PILLS[s.id] || null
      };
      if (n.pill) { n.kind = 'pill'; n.hw = (n.pill[1] - n.pill[0]) / 2 + 14; n.hh = 14; }
      else if (museum) { n.kind = 'museum'; n.hw = 17; n.hh = 9; }
      else if (n.start) { n.kind = 'start'; n.hw = 14; n.hh = 14; }
      else if (n.transfer) { n.kind = 'transfer'; n.hw = 7; n.hh = 7; }
      else { n.kind = 'stop'; n.hw = 4.5; n.hh = 4.5; }
      n.lab = labelFor(n, measure);
      // the stock badge sits on the corner away from the label
      n.badgeSide = /^(r|ar|br)$/.test(n.mode) ? -1 : 1;
      nodes[s.id] = n; order.push(n);
    });

    var lines = [], pair = {};
    (data.lines || []).forEach(function (l) {
      var route = ROUTES[l.id], ok = !!route;
      if (ok) {
        var ids = route.filter(function (it) { return typeof it === 'string' || typeof it[0] === 'string'; })
          .map(function (it) { return typeof it === 'string' ? it : it[0]; });
        ok = ids.join('|') === l.stops.join('|');
      }
      if (!ok) route = l.stops.slice();
      var pts = [], prevId = null, run = [];
      route.forEach(function (it) {
        var id = null, p;
        if (typeof it === 'string') { id = it; p = [nodes[it].x, nodes[it].y]; }
        else if (typeof it[0] === 'string') { id = it[0]; p = [it[1], it[2]]; }
        else p = [it[0], it[1]];
        pts.push(p);
        run.push(p);
        if (id) {
          if (prevId && !pair[prevId + '|' + id] && !pair[id + '|' + prevId]) pair[prevId + '|' + id] = run.slice();
          prevId = id; run = [p];
        }
      });
      lines.push({ id: l.id, name: l.name, trains: l.trains, color: l.color, stops: l.stops, pts: pts, routed: ok });
    });

    function pairGeom(a, b) {
      var g = pair[a + '|' + b];
      if (g) return g;
      g = pair[b + '|' + a];
      if (g) return g.slice().reverse();
      if (nodes[a] && nodes[b]) return [[nodes[a].x, nodes[a].y], [nodes[b].x, nodes[b].y]];
      return null;
    }
    return { nodes: nodes, order: order, lines: lines, pairGeom: pairGeom, museumAt: museumAt };
  }

  function labelFor(n, measure) {
    var rows = [{ t: n.label, b: !!n.start }];
    if (n.museum) rows.push({ t: MUSEUM_SHORT[n.museum.code] || n.museum.name, b: true });
    var H = rows.length * LINE_H, m = n.mode, anchor, x, top;
    if (m === 'r') { anchor = 'start'; x = n.x + n.hw + 6; top = n.y - H / 2; }
    else if (m === 'l') { anchor = 'end'; x = n.x - n.hw - 6; top = n.y - H / 2; }
    else if (m === 'a') { anchor = 'middle'; x = n.x; top = n.y - n.hh - (n.museum ? 11 : 5) - H; }
    else if (m === 'b') { anchor = 'middle'; x = n.x; top = n.y + n.hh + 5; }
    else if (m === 'ar') { anchor = 'start'; x = n.x + n.hw + 3; top = n.y - 5 - H; }
    else if (m === 'br') { anchor = 'start'; x = n.x + n.hw + 3; top = n.y + 5; }
    else if (m === 'al') { anchor = 'end'; x = n.x - n.hw - 3; top = n.y - 5 - H; }
    else { anchor = 'end'; x = n.x - n.hw - 3; top = n.y + 5; }
    x += n.dx; top += n.dy;
    var w = 0;
    rows.forEach(function (r, i) {
      r.y = top + 10 + i * LINE_H;
      r.w = measure(r.t, r.b, LABEL_SIZE);
      if (r.w > w) w = r.w;
    });
    var x0 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
    return { anchor: anchor, x: x, rows: rows, box: { x0: x0, y0: top + 1, x1: x0 + w, y1: top + H } };
  }

  /* ------------------------------------------------------------------ */
  /* Renderer                                                            */
  /* ------------------------------------------------------------------ */

  var NS = 'http://www.w3.org/2000/svg';
  var HOP_MS = 220;
  var MAX_K = 4;

  var st = null;            // current mount
  var museumCb = null;

  var CSS = [
    '.mapview{position:relative;width:100%;font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;color:var(--ink,#141414);',
    'background:var(--water,#dfe9ee);border-radius:var(--radius,10px);overflow:hidden;-webkit-user-select:none;user-select:none}',
    '.mapview.mapview--fill{height:100%}',
    '.mapview .mv-svg{display:block;width:100%;height:auto;aspect-ratio:1140/1150;max-height:88vh;cursor:grab;touch-action:pan-y}',
    '.mapview.mapview--narrow .mv-svg{aspect-ratio:4/5}',
    '.mapview.mapview--fill .mv-svg{height:100%;aspect-ratio:auto;max-height:none}',
    '.mapview.mapview--zoomed .mv-svg{touch-action:none}',
    '.mapview.mapview--dragging .mv-svg{cursor:grabbing}',
    '.mapview .mv-water{fill:var(--water,#dfe9ee)}',
    '.mapview .mv-land{fill:var(--land,#ece7da);stroke:var(--land,#ece7da);stroke-width:18;stroke-linejoin:round}',
    '.mapview .mv-park{fill:#d5e3c5}',
    '.mapview .mv-place{font-size:11px;font-weight:700;letter-spacing:2.5px;fill:var(--ink,#141414);opacity:.3;text-anchor:middle}',
    '.mapview .mv-place--park{font-size:9px;letter-spacing:1.5px;opacity:.4}',
    '.mapview .mv-case{fill:none;stroke:var(--land,#ece7da);stroke-width:9;stroke-linecap:round;stroke-linejoin:round}',
    '.mapview .mv-line{fill:none;stroke-width:5;stroke-linecap:round;stroke-linejoin:round}',
    '.mapview .mv-line--ferry{stroke-dasharray:2 9;stroke-width:5}',
    '.mapview .mv-case--ferry{stroke:none}',
    '.mapview .mv-stop{fill:#fff;stroke:var(--ink,#141414);stroke-width:2}',
    '.mapview .mv-xfer{fill:#fff;stroke:var(--ink,#141414);stroke-width:2.5}',
    '.mapview .mv-start-ring{fill:none;stroke:var(--accent,#fccc0a);stroke-width:5}',
    '.mapview .mv-start{fill:#fff;stroke:var(--ink,#141414);stroke-width:3}',
    '.mapview .mv-start-dot{fill:var(--ink,#141414)}',
    '.mapview .mv-tag rect{fill:var(--sign,#141414)}',
    '.mapview .mv-tag text{fill:var(--sign-text,#fff);font-size:9px;font-weight:700;letter-spacing:1px;text-anchor:middle}',
    '.mapview .mv-label{font-size:12px;fill:var(--ink,#141414)}',
    '.mapview .mv-label .mv-b{font-weight:700}',
    '.mapview .mv-museum{cursor:pointer;outline:none}',
    '.mapview .mv-museum .mv-hit{fill:transparent}',
    '.mapview .mv-museum .mv-badge{fill:var(--sign,#141414);stroke:#fff;stroke-width:1.5}',
    '.mapview .mv-museum .mv-code{fill:var(--sign-text,#fff);font-size:9.5px;font-weight:700;text-anchor:middle;letter-spacing:.3px}',
    '.mapview .mv-museum .mv-count-bg{fill:var(--accent,#fccc0a);stroke:var(--ink,#141414);stroke-width:1.2}',
    '.mapview .mv-museum .mv-count{fill:var(--ink,#141414);font-size:9.5px;font-weight:700;text-anchor:middle}',
    '.mapview .mv-museum:hover .mv-badge{stroke:var(--accent,#fccc0a);stroke-width:2.5}',
    '.mapview .mv-museum:focus-visible .mv-badge{stroke:var(--accent,#fccc0a);stroke-width:4}',
    '.mapview .mv-museum.mv-empty .mv-badge{fill:#b4afa3}',
    '.mapview .mv-museum.mv-empty .mv-count-g{display:none}',
    '.mapview .mv-label.mv-empty .mv-b{fill:var(--muted,#6b6b6b);font-weight:400}',
    '.mapview .mv-dim{transition:opacity .2s}',
    '.mapview.mapview--picking .mv-dim{opacity:.45}',
    '.mapview .mv-label{transition:opacity .2s}',
    '.mapview.mapview--picking .mv-label{opacity:.6}',
    '.mapview.mapview--picking .mv-label.mv-dest{opacity:1;font-weight:700}',
    '.mapview.mapview--picking .mv-museum{pointer-events:none}',
    '.mapview .mv-route{fill:none;stroke:var(--accent,#fccc0a);stroke-opacity:.75;stroke-width:15;stroke-linecap:round;stroke-linejoin:round}',
    '.mapview .mv-route-edge{fill:none;stroke:var(--ink,#141414);stroke-opacity:.28;stroke-width:19;stroke-linecap:round;stroke-linejoin:round}',
    '.mapview .mv-token{pointer-events:none}',
    '.mapview .mv-token-body{stroke:#fff;stroke-width:2}',
    '.mapview .mv-token-text{font-size:11px;font-weight:700;text-anchor:middle;fill:#fff;stroke:rgba(0,0,0,.6);stroke-width:2.2px;paint-order:stroke}',
    '.mapview .mv-token-ring{fill:none;stroke:var(--ink,#141414);stroke-width:2.5;display:none}',
    '.mapview .mv-token-halo{fill:none;stroke:var(--accent,#fccc0a);stroke-width:3;display:none;transform-box:fill-box;transform-origin:center}',
    '.mapview .mv-token.mv-active .mv-token-ring,.mapview .mv-token.mv-active .mv-token-halo{display:inline}',
    '.mapview .mv-token.mv-active .mv-token-halo{animation:mv-halo 1.6s ease-in-out infinite}',
    '.mapview .mv-target{cursor:pointer;outline:none}',
    '.mapview .mv-target-hit{fill:rgba(252,204,10,.001)}',
    '.mapview .mv-target-fill{fill:var(--accent,#fccc0a);fill-opacity:.22}',
    '.mapview .mv-target-edge{fill:none;stroke:var(--ink,#141414);stroke-width:7}',
    '.mapview .mv-target-ring{fill:none;stroke:var(--accent,#fccc0a);stroke-width:4}',
    '.mapview .mv-target-pulse{fill:none;stroke:var(--ink,#141414);stroke-width:2.5;transform-box:fill-box;transform-origin:center;animation:mv-pulse 1.4s ease-out infinite}',
    '.mapview .mv-target:hover .mv-target-fill{fill-opacity:.6}',
    '.mapview .mv-target:focus .mv-target-fill,.mapview .mv-target:focus-visible .mv-target-fill{fill-opacity:.7}',
    '.mapview .mv-target:focus-visible .mv-target-edge{stroke-width:11}',
    '.mapview .mv-ping{fill:none;stroke:var(--ink,#141414);stroke-width:3;transform-box:fill-box;transform-origin:center;animation:mv-pulse 1s ease-out 2;pointer-events:none}',
    '.mapview .mv-controls{position:absolute;top:8px;right:8px;display:flex;flex-direction:column;gap:6px;z-index:2}',
    '.mapview .mv-btn{width:44px;height:44px;padding:0;border:2px solid var(--ink,#141414);border-radius:var(--radius,10px);',
    'background:var(--panel,#fff);color:var(--ink,#141414);cursor:pointer;display:flex;align-items:center;justify-content:center}',
    '.mapview .mv-btn:hover{background:var(--accent,#fccc0a)}',
    '.mapview .mv-btn:focus-visible{outline:3px solid var(--accent,#fccc0a);outline-offset:2px}',
    '.mapview .mv-btn:disabled{opacity:.4;cursor:default;background:var(--panel,#fff)}',
    '.mapview .mv-btn svg{width:20px;height:20px;display:block}',
    '@keyframes mv-pulse{0%{transform:scale(1);opacity:.9}100%{transform:scale(1.9);opacity:0}}',
    '@keyframes mv-halo{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.25);opacity:.45}}',
    '@media (prefers-reduced-motion: reduce){.mapview .mv-target-pulse,.mapview .mv-ping,.mapview .mv-token.mv-active .mv-token-halo{animation:none}',
    '.mapview .mv-target-pulse,.mapview .mv-ping{opacity:0}.mapview .mv-dim{transition:none}}'
  ].join('\n');

  function injectCss() {
    if (document.getElementById('mapview-style')) return;
    var s = document.createElement('style');
    s.id = 'mapview-style';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function pointsAttr(pts) { return pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' '); }
  function reducedMotion() {
    try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    catch (e) { return false; }
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function activate(node, fn) {
    node.addEventListener('click', function (ev) { fn(ev); });
    node.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') { ev.preventDefault(); fn(ev); }
    });
  }

  /* ---------- mount ---------- */

  function mount(container, data) {
    if (!container) return;
    data = data || root.GAME_DATA;
    if (!data) return;
    injectCss();
    if (st) teardown();
    var hadHeight = container.clientHeight >= 240 && !container.querySelector('.mapview');
    while (container.firstChild) container.removeChild(container.firstChild);

    var model = buildModel(data);
    var wrap = document.createElement('div');
    wrap.className = 'mapview' + (hadHeight ? ' mapview--fill' : '');
    container.appendChild(wrap);

    var svg = el('svg', {
      'class': 'mv-svg', viewBox: VB.x + ' ' + VB.y + ' ' + VB.w + ' ' + VB.h,
      preserveAspectRatio: 'xMidYMid meet', role: 'group',
      'aria-label': 'Subway style map of New York City museums'
    }, wrap);
    var vp = el('g', { 'class': 'mv-viewport' }, svg);

    st = {
      container: container, wrap: wrap, svg: svg, vp: vp, data: data, model: model,
      players: [], tokens: {}, active: null, stock: {}, museumEls: {}, labelEls: {},
      picking: null, view: { k: 1, cx: VB.x + VB.w / 2, cy: VB.y + VB.h / 2 }, userMoved: false,
      homed: false, cleanup: [], tween: null, anims: {}
    };

    drawBase(st);
    st.gRoutes = el('g', { 'class': 'mv-routes', 'aria-hidden': 'true' }, vp);
    drawStations(st);
    st.gPing = el('g', { 'aria-hidden': 'true' }, vp);
    st.gTokens = el('g', { 'class': 'mv-tokens', 'aria-hidden': 'true' }, vp);
    st.gTargets = el('g', { 'class': 'mv-targets' }, vp);
    buildControls(st);
    bindPanZoom(st);
    onResize();
    applyView(false);
  }

  function teardown() {
    if (!st) return;
    st.cleanup.forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } });
    Object.keys(st.anims).forEach(function (id) { var a = st.anims[id]; if (a && a.finish) a.finish(); });
    if (st.tween) cancelAnimationFrame(st.tween);
    st = null;
  }

  function drawBase(s) {
    var vp = s.vp, m = s.model;
    var base = el('g', { 'class': 'mv-dim', 'aria-hidden': 'true' }, vp);
    el('rect', { 'class': 'mv-water', x: -3000, y: -3000, width: 7000, height: 7000 }, base);
    LAND.forEach(function (poly) { el('polygon', { 'class': 'mv-land', points: pointsAttr(poly) }, base); });
    el('rect', { 'class': 'mv-park', x: PARK.x, y: PARK.y, width: PARK.w, height: PARK.h, rx: 6 }, base);
    PLACE_NAMES.forEach(function (p) {
      var t = el('text', { 'class': 'mv-place' + (p.park ? ' mv-place--park' : ''), x: p.x, y: p.y }, base);
      t.textContent = p.t;
    });
    var gl = el('g', { 'class': 'mv-lines' }, base);
    // casings first so that crossings stay readable, then the colored lines
    m.lines.forEach(function (l) {
      el('polyline', { 'class': 'mv-case' + (l.id === 'ferry' ? ' mv-case--ferry' : ''), points: pointsAttr(l.pts) }, gl);
    });
    m.lines.forEach(function (l) {
      var p = el('polyline', {
        'class': 'mv-line' + (l.id === 'ferry' ? ' mv-line--ferry' : ''), points: pointsAttr(l.pts), stroke: l.color
      }, gl);
      p.setAttribute('data-line', l.id);
    });
  }

  function drawStations(s) {
    var m = s.model, vp = s.vp;
    var gs = el('g', { 'class': 'mv-stations mv-dim', 'aria-hidden': 'true' }, vp);
    var glab = el('g', { 'class': 'mv-labels', 'aria-hidden': 'true' }, vp);
    var gm = el('g', { 'class': 'mv-museums' }, vp);

    m.order.forEach(function (n) {
      if (n.kind === 'pill') {
        el('rect', { 'class': 'mv-xfer', x: n.pill[0] - 14, y: n.y - 14, width: n.pill[1] - n.pill[0] + 28, height: 28, rx: 14 }, gs);
      } else if (n.kind === 'start') {
        el('circle', { 'class': 'mv-start-ring', cx: n.x, cy: n.y, r: 18 }, gs);
        el('circle', { 'class': 'mv-start', cx: n.x, cy: n.y, r: 13 }, gs);
        el('circle', { 'class': 'mv-start-dot', cx: n.x, cy: n.y, r: 4.5 }, gs);
        var tag = el('g', { 'class': 'mv-tag' }, gs);
        el('rect', { x: START_TAG.x, y: START_TAG.y, width: START_TAG.w, height: START_TAG.h, rx: 3 }, tag);
        el('text', { x: START_TAG.x + START_TAG.w / 2 + 0.5, y: START_TAG.y + 10.5 }, tag).textContent = 'START';
      } else if (n.kind === 'transfer') {
        el('circle', { 'class': 'mv-xfer', cx: n.x, cy: n.y, r: 7 }, gs);
      } else if (n.kind === 'stop') {
        el('circle', { 'class': 'mv-stop', cx: n.x, cy: n.y, r: 4.5 }, gs);
      }

      var t = el('text', { 'class': 'mv-label', 'text-anchor': n.lab.anchor }, glab);
      n.lab.rows.forEach(function (r) {
        var ts = el('tspan', { x: n.lab.x, y: r.y }, t);
        if (r.b) ts.setAttribute('class', 'mv-b');
        ts.textContent = r.t;
      });
      el('title', null, t).textContent = n.name;
      s.labelEls[n.id] = t;

      if (n.museum) {
        var code = n.museum.code;
        var g = el('g', { 'class': 'mv-museum', role: 'button', tabindex: '0' }, gm);
        g.setAttribute('data-museum', code);
        el('rect', { 'class': 'mv-hit', x: n.x - 23, y: n.y - 20, width: 46, height: 36 }, g);
        el('rect', { 'class': 'mv-badge', x: n.x - 17, y: n.y - 9, width: 34, height: 18, rx: 5 }, g);
        el('text', { 'class': 'mv-code', x: n.x, y: n.y + 3.5 }, g).textContent = code;
        g.appendChild(document.createTextNode(' '));   // keeps the code and the count apart when read as text
        var cg = el('g', { 'class': 'mv-count-g' }, g);
        var bx = n.x + n.badgeSide * 16, by = n.y - 10;
        el('circle', { 'class': 'mv-count-bg', cx: bx, cy: by, r: 7.5 }, cg);
        var ct = el('text', { 'class': 'mv-count', x: bx, y: by + 3.4 }, cg);
        var max = (s.data.rules && s.data.rules.maxTreasuresPerMuseum) || (n.museum.treasures ? n.museum.treasures.length : 6);
        s.museumEls[code] = { g: g, count: ct, node: n };
        s.stock[code] = max;
        activate(g, function () {
          if (s.picking || s.dragged) return;
          if (museumCb) museumCb(code);
        });
        paintMuseum(s, code);
      }
    });
  }

  function paintMuseum(s, code) {
    var me = s.museumEls[code];
    if (!me) return;
    var c = s.stock[code];
    var empty = !(c > 0);
    me.count.textContent = empty ? '' : String(c);
    me.g.classList.toggle('mv-empty', empty);
    var lab = s.labelEls[me.node.id];
    if (lab) lab.classList.toggle('mv-empty', empty);
    var left = empty ? 'no treasures left' : c === 1 ? '1 treasure left' : c + ' treasures left';
    // The name starts with what is printed on the badge, so voice control users can say what they see.
    me.g.setAttribute('aria-label', code + (empty ? '' : ' ' + c) + ', ' + me.node.museum.name + ' at ' + me.node.name + ': ' + left + '. Show museum details');
  }

  /* ---------- controls, pan and zoom ---------- */

  function icon(kind) {
    var s = el('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true', focusable: 'false' });
    var a = { fill: 'none', stroke: 'currentColor', 'stroke-width': 2.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    function path(d) { var p = el('path', a, s); p.setAttribute('d', d); }
    if (kind === 'in') path('M10 4v12M4 10h12');
    else if (kind === 'out') path('M4 10h12');
    else path('M3 8V3h5M17 8V3h-5M3 12v5h5M17 12v5h-5');
    return s;
  }

  function buildControls(s) {
    var box = document.createElement('div');
    box.className = 'mv-controls';
    function btn(kind, label, fn) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'mv-btn';
      b.setAttribute('aria-label', label); b.title = label;
      b.appendChild(icon(kind));
      b.addEventListener('click', function () { s.userMoved = true; fn(); });
      box.appendChild(b);
      return b;
    }
    s.btnIn = btn('in', 'Zoom in', function () { zoomBy(1.4); });
    s.btnOut = btn('out', 'Zoom out', function () { zoomBy(1 / 1.4); });
    s.btnReset = btn('reset', 'Show the whole map', function () { setView(1, VB.x + VB.w / 2, VB.y + VB.h / 2, true); });
    s.wrap.appendChild(box);
  }

  function clampView(v) {
    v.k = clamp(v.k, 1, MAX_K);
    var hw = VB.w / (2 * v.k), hh = VB.h / (2 * v.k);
    v.cx = clamp(v.cx, VB.x + hw, VB.x + VB.w - hw);
    v.cy = clamp(v.cy, VB.y + hh, VB.y + VB.h - hh);
    return v;
  }

  function applyView() {
    if (!st) return;
    var v = clampView(st.view);
    var tx = VB.x + VB.w / 2 - v.cx * v.k, ty = VB.y + VB.h / 2 - v.cy * v.k;
    st.vp.setAttribute('transform', 'translate(' + tx.toFixed(2) + ' ' + ty.toFixed(2) + ') scale(' + v.k.toFixed(4) + ')');
    st.wrap.classList.toggle('mapview--zoomed', v.k > 1.01);
    if (st.btnIn) st.btnIn.disabled = v.k >= MAX_K - 0.001;
    if (st.btnOut) st.btnOut.disabled = v.k <= 1.001;
    sizeTargets();
  }

  function setView(k, cx, cy, animate) {
    if (!st) return;
    var s = st, to = clampView({ k: k, cx: cx, cy: cy });
    if (s.tween) { cancelAnimationFrame(s.tween); s.tween = null; }
    if (!animate || reducedMotion() || typeof requestAnimationFrame !== 'function') {
      s.view = to; applyView(); return;
    }
    var from = { k: s.view.k, cx: s.view.cx, cy: s.view.cy }, t0 = null, D = 240;
    function step(ts) {
      if (st !== s) return;
      if (t0 === null) t0 = ts;
      var t = clamp((ts - t0) / D, 0, 1), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      s.view = { k: from.k + (to.k - from.k) * e, cx: from.cx + (to.cx - from.cx) * e, cy: from.cy + (to.cy - from.cy) * e };
      applyView();
      if (t < 1) s.tween = requestAnimationFrame(step); else s.tween = null;
    }
    s.tween = requestAnimationFrame(step);
  }

  function zoomBy(f, wx, wy) {
    if (!st) return;
    var v = st.view, k2 = clamp(v.k * f, 1, MAX_K);
    if (wx === undefined) { setView(k2, v.cx, v.cy, true); return; }
    // keep the world point (wx, wy) under the pointer
    var cx = wx - (wx - v.cx) * (v.k / k2), cy = wy - (wy - v.cy) * (v.k / k2);
    setView(k2, cx, cy, false);
  }

  // screen pixels per SVG unit before the zoom transform
  function baseScale() {
    if (!st) return 1;
    var r = st.svg.getBoundingClientRect();
    if (!r.width || !r.height) return 1;
    return Math.min(r.width / VB.w, r.height / VB.h);
  }
  // half extents of what is visible, in world units
  function visibleHalf() {
    var r = st.svg.getBoundingClientRect(), b = baseScale() * st.view.k;
    if (!r.width || !r.height) return { hw: VB.w / (2 * st.view.k), hh: VB.h / (2 * st.view.k) };
    return { hw: Math.min(r.width / (2 * b), VB.w / 2), hh: Math.min(r.height / (2 * b), VB.h / 2) };
  }
  function clientToWorld(cx, cy) {
    var r = st.svg.getBoundingClientRect(), b = baseScale() * st.view.k;
    return [st.view.cx + (cx - (r.left + r.width / 2)) / b, st.view.cy + (cy - (r.top + r.height / 2)) / b];
  }

  function isVisible(x, y, pad) {
    var h = visibleHalf(), v = st.view;
    return Math.abs(x - v.cx) <= h.hw - pad && Math.abs(y - v.cy) <= h.hh - pad;
  }

  function ensureVisible(points, pad) {
    if (!st || !points.length) return;
    pad = pad || 50;
    var all = points.every(function (p) { return isVisible(p[0], p[1], Math.min(pad, 40 / st.view.k + 10)); });
    if (all) return;
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    points.forEach(function (p) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
    var r = st.svg.getBoundingClientRect(), b = baseScale();
    var vw = r.width ? r.width / b : VB.w, vh = r.height ? r.height / b : VB.h;
    var kFit = Math.min(vw / (x1 - x0 + 2 * pad), vh / (y1 - y0 + 2 * pad));
    var k = clamp(Math.min(st.view.k, kFit), 1, MAX_K);
    setView(k, (x0 + x1) / 2, (y0 + y1) / 2, true);
  }

  function onResize() {
    if (!st) return;
    var w = st.wrap.clientWidth;
    if (!w) return;
    st.wrap.classList.toggle('mapview--narrow', w < 560);
    if (!st.homed) {
      st.homed = true;
      if (!st.userMoved) {
        // on small screens start zoomed in around the start station so that labels are readable
        var b = baseScale(), k0 = clamp(0.78 / b, 1, 2.8);
        var home = st.model.nodes[st.data.start];
        if (k0 > 1.05 && home) st.view = { k: k0, cx: home.x, cy: home.y - 30 };
      }
    }
    applyView();
  }

  function bindPanZoom(s) {
    var svg = s.svg, ptrs = {}, drag = null, pinch = null;
    function count() { return Object.keys(ptrs).length; }

    function down(ev) {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      ptrs[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      if (count() === 1) {
        drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, cx: s.view.cx, cy: s.view.cy, moved: false };
        s.dragged = false;
      } else if (count() === 2) {
        var ids = Object.keys(ptrs), a = ptrs[ids[0]], b = ptrs[ids[1]];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: s.view.k };
        drag = null; s.dragged = true;
      }
    }
    function move(ev) {
      if (!ptrs[ev.pointerId]) return;
      ptrs[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      if (pinch && count() >= 2) {
        var ids = Object.keys(ptrs), a = ptrs[ids[0]], b = ptrs[ids[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        var mid = clientToWorld((a.x + b.x) / 2, (a.y + b.y) / 2);
        var k2 = clamp(pinch.k * d / pinch.d, 1, MAX_K), v = s.view;
        s.userMoved = true;
        setView(k2, mid[0] - (mid[0] - v.cx) * (v.k / k2), mid[1] - (mid[1] - v.cy) * (v.k / k2), false);
        ev.preventDefault();
        return;
      }
      if (!drag || drag.id !== ev.pointerId) return;
      var dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < 6) return;
        if (s.view.k <= 1.01) { drag = null; return; }   // nothing to pan when the whole map shows
        drag.moved = true; s.dragged = true; s.userMoved = true;
        s.wrap.classList.add('mapview--dragging');
        try { svg.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      }
      var b2 = baseScale() * s.view.k;
      setView(s.view.k, drag.cx - dx / b2, drag.cy - dy / b2, false);
      ev.preventDefault();
    }
    function up(ev) {
      delete ptrs[ev.pointerId];
      if (count() < 2) pinch = null;
      if (drag && drag.id === ev.pointerId) {
        try { svg.releasePointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
        drag = null;
      }
      s.wrap.classList.remove('mapview--dragging');
      // let the click that follows a drag be swallowed, then forget it
      setTimeout(function () { s.dragged = false; }, 0);
    }
    function clickCapture(ev) {
      if (s.dragged) { ev.stopPropagation(); ev.preventDefault(); }
    }
    function wheel(ev) {
      if (!(ev.ctrlKey || ev.metaKey)) return;   // plain wheel keeps scrolling the page
      ev.preventDefault();
      var w = clientToWorld(ev.clientX, ev.clientY);
      s.userMoved = true;
      zoomBy(Math.exp(-ev.deltaY * 0.01), w[0], w[1]);
    }
    function dbl(ev) {
      if (ev.target && ev.target.closest && ev.target.closest('.mv-target, .mv-museum')) return;
      var w = clientToWorld(ev.clientX, ev.clientY);
      s.userMoved = true;
      var k2 = clamp(s.view.k * 1.6, 1, MAX_K), v = s.view;
      setView(k2, w[0] - (w[0] - v.cx) * (v.k / k2), w[1] - (w[1] - v.cy) * (v.k / k2), true);
    }
    svg.addEventListener('pointerdown', down);
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
    svg.addEventListener('click', clickCapture, true);
    svg.addEventListener('wheel', wheel, { passive: false });
    svg.addEventListener('dblclick', dbl);

    var ro = null;
    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(function () { onResize(); });
      ro.observe(s.wrap);
      s.cleanup.push(function () { ro.disconnect(); });
    }
    var onWin = function () { onResize(); };
    root.addEventListener('resize', onWin);
    s.cleanup.push(function () { root.removeEventListener('resize', onWin); });
  }

  /* ---------- tokens ---------- */

  function initialOf(name) {
    var t = String(name === undefined || name === null ? '' : name).trim();
    return t ? Array.from(t)[0].toUpperCase() : '?';
  }

  function clusterOffsets(n) {
    if (n <= 1) return [[0, 0]];
    if (n === 2) return [[-10, 0], [10, 0]];
    var R = Math.max(11.5, 10.5 / Math.sin(Math.PI / n)), out = [];
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + i * 2 * Math.PI / n;
      out.push([R * Math.cos(a), R * Math.sin(a)]);
    }
    return out;
  }

  function setPlayers(players) {
    if (!st) return;
    var s = st, seen = {};
    s.players = (players || []).map(function (p) { return { id: p.id, name: p.name, color: p.color, station: p.station }; });
    s.players.forEach(function (p) {
      seen[p.id] = true;
      var tk = s.tokens[p.id];
      if (!tk) {
        var g = el('g', { 'class': 'mv-token' }, s.gTokens);
        el('circle', { 'class': 'mv-token-halo', r: 15.5 }, g);
        el('circle', { 'class': 'mv-token-ring', r: 12.5 }, g);
        var body = el('circle', { 'class': 'mv-token-body', r: 9.5 }, g);
        var tx = el('text', { 'class': 'mv-token-text', y: 4 }, g);
        tk = s.tokens[p.id] = { g: g, body: body, text: tx, x: null, y: null };
      }
      tk.body.setAttribute('fill', p.color || '#555');
      tk.text.textContent = initialOf(p.name);
    });
    Object.keys(s.tokens).forEach(function (id) {
      if (!seen[id]) {
        if (s.anims[id] && s.anims[id].finish) s.anims[id].finish();
        var g = s.tokens[id].g;
        if (g.parentNode) g.parentNode.removeChild(g);
        delete s.tokens[id];
      }
    });
    layoutTokens();
    paintActive();
  }

  function placeToken(tk, x, y) {
    tk.x = x; tk.y = y;
    tk.g.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')');
  }

  function layoutTokens() {
    if (!st) return;
    var s = st, groups = {};
    s.players.forEach(function (p) {
      if (!s.model.nodes[p.station]) return;
      (groups[p.station] = groups[p.station] || []).push(p);
    });
    Object.keys(groups).forEach(function (sid) {
      var n = s.model.nodes[sid], list = groups[sid], off = clusterOffsets(list.length);
      list.forEach(function (p, i) {
        var tk = s.tokens[p.id];
        if (!tk || s.anims[p.id]) return;
        placeToken(tk, n.x + off[i][0], n.y + off[i][1]);
      });
    });
  }

  function paintActive() {
    if (!st) return;
    var s = st;
    Object.keys(s.tokens).forEach(function (id) {
      var on = s.active !== null && String(s.active) === String(id);
      s.tokens[id].g.classList.toggle('mv-active', on);
      if (on) s.gTokens.appendChild(s.tokens[id].g);   // active token on top
    });
  }

  function findPlayer(id) {
    if (!st) return null;
    for (var i = 0; i < st.players.length; i++) if (String(st.players[i].id) === String(id)) return st.players[i];
    return null;
  }

  function setActive(playerId) {
    if (!st) return;
    st.active = (playerId === undefined) ? null : playerId;
    paintActive();
    var p = findPlayer(playerId), n = p && st.model.nodes[p.station];
    if (n && st.view.k > 1.01 && !st.anims[p.id]) ensureVisible([[n.x, n.y]], 70);
  }

  function animateMove(playerId, path) {
    if (!st) return Promise.resolve();
    var s = st, p = findPlayer(playerId), tk = p && s.tokens[p.id];
    var stops = (path || []).filter(function (id) { return !!s.model.nodes[id]; });
    if (!p || !tk || !stops.length) return Promise.resolve();
    if (s.anims[p.id] && s.anims[p.id].finish) s.anims[p.id].finish();
    var last = stops[stops.length - 1];

    if (reducedMotion() || typeof requestAnimationFrame !== 'function') {
      p.station = last; layoutTokens();
      if (s.view.k > 1.01) ensureVisible([[s.model.nodes[last].x, s.model.nodes[last].y]], 70);
      return Promise.resolve();
    }

    return new Promise(function (resolve) {
      var done = false, raf = null, timer = null;
      var pts = [[tk.x === null ? s.model.nodes[stops[0]].x : tk.x, tk.y === null ? s.model.nodes[stops[0]].y : tk.y]];
      stops.forEach(function (id) { pts.push([s.model.nodes[id].x, s.model.nodes[id].y]); });
      var total = stops.length * HOP_MS, t0 = null;
      s.gTokens.appendChild(tk.g);
      if (s.view.k > 1.01) ensureVisible(pts, 70);

      function finish() {
        if (done) return;
        done = true;
        if (raf) cancelAnimationFrame(raf);
        if (timer) clearTimeout(timer);
        delete s.anims[p.id];
        p.station = last;
        if (st === s) { layoutTokens(); paintActive(); }
        resolve();
      }
      function step(ts) {
        if (done) return;
        if (t0 === null) t0 = ts;
        var el2 = ts - t0;
        if (el2 >= total) { finish(); return; }
        var i = Math.floor(el2 / HOP_MS), t = (el2 - i * HOP_MS) / HOP_MS;
        var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        var a = pts[i], b = pts[i + 1];
        var lift = Math.sin(Math.PI * t) * 7;          // a little hop
        placeToken(tk, a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e - lift);
        raf = requestAnimationFrame(step);
      }
      s.anims[p.id] = { finish: finish };
      raf = requestAnimationFrame(step);
      // safety net: frames stop in a hidden tab, the game must not hang
      timer = setTimeout(finish, total + 700);
    });
  }

  /* ---------- stock ---------- */

  function setStock(counts) {
    if (!st || !counts) return;
    Object.keys(counts).forEach(function (code) {
      if (!st.museumEls[code]) return;
      var v = counts[code];
      if (v && typeof v === 'object' && typeof v.length === 'number') v = v.length;   // tolerate arrays of treasures
      st.stock[code] = Math.max(0, Number(v) || 0);
      paintMuseum(st, code);
    });
  }

  /* ---------- destinations ---------- */

  function targetRadius() {
    if (!st) return 23;
    var px = baseScale() * st.view.k;          // screen pixels per world unit
    return clamp(23 / (px || 1), 23, 60);
  }
  function sizeTargets() {
    if (!st || !st.picking) return;
    var r = targetRadius();
    st.picking.hits.forEach(function (c) { c.setAttribute('r', r.toFixed(1)); });
  }

  function clearDestinations() {
    if (!st) return;
    var s = st;
    [s.gRoutes, s.gTargets].forEach(function (g) { while (g.firstChild) g.removeChild(g.firstChild); });
    s.picking = null;
    s.wrap.classList.remove('mapview--picking');
    Object.keys(s.labelEls).forEach(function (id) { s.labelEls[id].classList.remove('mv-dest'); });
  }

  function showDestinations(dests, onPick) {
    if (!st) return;
    clearDestinations();
    var s = st, m = s.model;
    dests = dests || [];
    if (!dests.length) return;
    var actor = findPlayer(s.active), origin = actor && m.nodes[actor.station] ? actor.station : null;
    s.picking = { hits: [] };
    s.wrap.classList.add('mapview--picking');

    // draw every stretch of track once, however many candidate paths share it
    var seen = {}, stretches = [], focus = [];
    if (origin) focus.push([m.nodes[origin].x, m.nodes[origin].y]);
    dests.forEach(function (d) {
      var prev = origin;
      (d.path || []).forEach(function (id) {
        if (prev && m.nodes[id] && !seen[prev + '|' + id] && !seen[id + '|' + prev]) {
          seen[prev + '|' + id] = true;
          var g = m.pairGeom(prev, id);
          if (g) stretches.push(g);
        }
        if (m.nodes[id]) prev = id;
      });
    });
    stretches.forEach(function (g) { el('polyline', { 'class': 'mv-route-edge', points: pointsAttr(g) }, s.gRoutes); });
    stretches.forEach(function (g) { el('polyline', { 'class': 'mv-route', points: pointsAttr(g) }, s.gRoutes); });

    var r = targetRadius(), picked = false;
    dests.forEach(function (d, i) {
      var n = m.nodes[d.station];
      if (!n) return;
      focus.push([n.x, n.y]);
      if (s.labelEls[d.station]) s.labelEls[d.station].classList.add('mv-dest');
      var museum = null;
      if (d.museum) (s.data.museums || []).forEach(function (mu) { if (mu.code === d.museum) museum = mu; });
      if (!museum && n.museum) museum = n.museum;
      var label = 'Move to ' + n.name + (museum ? ', ' + museum.name : '') + (d.stoppedEarly ? ' (end of the line)' : '');
      var g = el('g', { 'class': 'mv-target', role: 'button', tabindex: '0', 'aria-label': label }, s.gTargets);
      g.setAttribute('data-station', d.station);
      el('title', null, g).textContent = label;
      s.picking.hits.push(el('circle', { 'class': 'mv-target-hit', cx: n.x, cy: n.y, r: r.toFixed(1) }, g));
      el('circle', { 'class': 'mv-target-pulse', cx: n.x, cy: n.y, r: 21 }, g);
      el('circle', { 'class': 'mv-target-fill', cx: n.x, cy: n.y, r: 21 }, g);
      el('circle', { 'class': 'mv-target-edge', cx: n.x, cy: n.y, r: 21 }, g);
      el('circle', { 'class': 'mv-target-ring', cx: n.x, cy: n.y, r: 21 }, g);
      activate(g, function (ev) {
        if (picked || s.dragged) return;
        picked = true;
        if (ev && ev.stopPropagation) ev.stopPropagation();
        if (st === s) clearDestinations();
        if (typeof onPick === 'function') onPick(i);
      });
      g.addEventListener('focus', function () {
        if (st === s && s.view.k > 1.01 && !isVisible(n.x, n.y, 30)) setView(s.view.k, n.x, n.y, true);
      });
    });
    ensureVisible(focus, 60);
  }

  /* ---------- misc ---------- */

  function focusStation(stationId) {
    if (!st) return;
    var n = st.model.nodes[stationId];
    if (!n) return;
    if (st.view.k > 1.01) ensureVisible([[n.x, n.y]], 80);
    while (st.gPing.firstChild) st.gPing.removeChild(st.gPing.firstChild);
    if (reducedMotion()) return;
    var s = st, c = el('circle', { 'class': 'mv-ping', cx: n.x, cy: n.y, r: 16 }, st.gPing);
    setTimeout(function () { if (c.parentNode && st === s) c.parentNode.removeChild(c); }, 2200);
  }

  function onMuseumClick(fn) { museumCb = typeof fn === 'function' ? fn : null; }

  var api = {
    mount: mount,
    setPlayers: setPlayers,
    setStock: setStock,
    setActive: setActive,
    showDestinations: showDestinations,
    clearDestinations: clearDestinations,
    animateMove: animateMove,
    focusStation: focusStation,
    onMuseumClick: onMuseumClick
  };

  root.MapView = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      MapView: api, VB: VB, LAYOUT: LAYOUT, ROUTES: ROUTES, MUSEUM_SHORT: MUSEUM_SHORT,
      PLACE_NAMES: PLACE_NAMES, START_TAG: START_TAG, PARK: PARK, buildModel: buildModel, estWidth: estWidth
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);

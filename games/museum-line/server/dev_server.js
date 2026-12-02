/* Local test server: serves public/ and runs the same referee in memory.
   node games/museum-line/server/dev_server.js [port]      then open http://localhost:8765/museum-line/ */
var http = require('http'), fs = require('fs'), path = require('path');
var Engine = require('../src/engine.js');
var DATA = require('../data/nyc_museum_game_data.json');
var createReferee = require('./core.js').createReferee;
var rows = {};
var clockSkew = 0;
var store = {
  async load(c) { return rows[c] ? JSON.parse(JSON.stringify(rows[c])) : null; },
  async version(c) { return rows[c] ? rows[c].version : null; },
  async insert(r) { if (rows[r.code]) return false; rows[r.code] = JSON.parse(JSON.stringify(r)); return true; },
  async update(r, v) { if (!rows[r.code] || rows[r.code].version !== v) return false; rows[r.code] = JSON.parse(JSON.stringify(r)); return true; },
  async cleanup() {}
};
var handle = createReferee({ Engine: Engine, DATA: DATA, store: store, now: function () { return Date.now() + clockSkew; } });
var PUBLIC = path.join(__dirname, '..', '..', '..', 'public');
var TYPES = { '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg', '.js': 'text/javascript', '.css': 'text/css' };
http.createServer(function (req, res) {
  var url = req.url.split('?')[0];
  if (url === '/api/museum-line' && req.method === 'POST') {
    var buf = '';
    req.on('data', function (d) { buf += d; });
    req.on('end', async function () {
      var body = null; try { body = JSON.parse(buf); } catch (e) {}
      if (body && body.action === '__skew') { clockSkew += Number(body.ms) || 0; res.end('{}'); return; }   // tests only
      var out = await handle(body);
      res.writeHead(out.status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out.body));
    });
    return;
  }
  if (url.endsWith('/')) url += 'index.html';
  var file = path.join(PUBLIC, path.normalize(url));
  if (file.indexOf(PUBLIC) !== 0) { res.writeHead(403); res.end(); return; }
  fs.stat(file, function (err, st) {
    if (!err && st.isDirectory()) { res.writeHead(308, { Location: req.url.split('?')[0] + '/' }); res.end(); return; }
    fs.readFile(file, function (e, data) {
      if (e) { res.writeHead(404); res.end('Not found'); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }); res.end(data);
    });
  });
}).listen(Number(process.argv[2]) || 8765, function () { console.log('Museum Line test server on port ' + (Number(process.argv[2]) || 8765)); });

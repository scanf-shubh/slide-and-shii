// VOX Parkour server: static hosting + WebSocket rooms on one port.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { WebSocketServer } = require('ws');

const PORT = parseInt(process.env.PORT, 10) || 8080;
const HOST = process.env.HOST || '0.0.0.0'; // listen on all interfaces so other devices can connect
const ROOT = __dirname;
const MAX_PLAYERS = 10; // must match MAX_PLAYERS in js/game.js (was 4 -> caused "room full")
const HEARTBEAT_MS = 25000; // keeps proxies (Render/Railway/ngrok/Cloudflare) from dropping idle sockets

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.map': 'application/json; charset=utf-8',
};

const rooms = new Map();
let nextId = 1;

const server = http.createServer((req, res) => {
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch (e) { res.writeHead(400); return res.end('Bad request'); }

  if (url.pathname === '/api/health') {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
    });
    return res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
  }

  let file;
  try { file = decodeURIComponent(url.pathname); } catch (e) { res.writeHead(400); return res.end('Bad request'); }
  if (file === '/') file = '/index.html';
  const target = path.normalize(path.join(ROOT, file));
  if (target !== ROOT && !target.startsWith(ROOT + path.sep)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(target, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }
    const ext = path.extname(target).toLowerCase();
    const noStore = ext === '.html' || ext === '.js' || ext === '.css' || ext === '.json';
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': noStore ? 'no-store' : 'public, max-age=3600',
    });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, maxPayload: 1024 * 1024 });

function send(ws, msg) {
  if (ws && ws.readyState === 1) {
    try { ws.send(JSON.stringify(msg)); } catch (e) {}
  }
}

function broadcast(room, msg, exceptId) {
  room.clients.forEach((client, id) => {
    if (id !== exceptId) send(client.ws, msg);
  });
}

wss.on('connection', (ws) => {
  const id = 's_' + nextId++;
  ws.meta = { id, room: null };
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('error', () => {});

  send(ws, { type: 'hello', id });

  ws.on('message', (raw) => {
    ws.isAlive = true;
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch (e) { return; }
    if (!msg || !msg.type) return;

    if (msg.type === 'join_room') {
      if (ws.meta.room) return; // already joined
      const rc = String(msg.room || 'MAIN').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'MAIN';
      let room = rooms.get(rc);
      if (!room) {
        room = { code: rc, clients: new Map(), hostId: null };
        rooms.set(rc, room);
      }
      if (room.clients.size >= MAX_PLAYERS) {
        send(ws, { type: 'room_full', room: rc });
        return;
      }
      const isHost = room.clients.size === 0;
      if (isHost) room.hostId = id;
      room.clients.set(id, { ws, name: String(msg.name || 'Player').slice(0, 16), skin: msg.skin || 'steve' });
      ws.meta.room = rc;
      send(ws, { type: 'welcome', id, isHost, room: rc });
      broadcast(room, { type: 'player_joined', id }, id);
      return;
    }

    if (msg.type === 'ping') {
      send(ws, { type: 'pong', t: msg.t });
      return;
    }

    const room = rooms.get(ws.meta.room);
    if (!room) return;
    msg.id = id;
    msg.from = id;
    msg.host = room.hostId === id;
    if (msg.to) {
      const target = room.clients.get(msg.to);
      if (target) send(target.ws, msg);
    } else {
      broadcast(room, msg, id);
    }
  });

  ws.on('close', () => {
    const rc = ws.meta.room;
    if (!rc) return;
    const room = rooms.get(rc);
    if (!room) return;
    room.clients.delete(id);
    broadcast(room, { type: 'player_left', id });
    if (room.clients.size === 0) {
      rooms.delete(rc);
      return;
    }
    if (room.hostId === id) {
      room.hostId = room.clients.keys().next().value;
      broadcast(room, { type: 'host_changed', id: room.hostId });
    }
  });
});

// Drop dead connections (phones that lost wifi, closed laptops) so rooms don't fill with ghosts.
const heartbeat = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) return ws.terminate();
    ws.isAlive = false;
    try { ws.ping(); } catch (e) {}
  });
}, HEARTBEAT_MS);
wss.on('close', () => clearInterval(heartbeat));

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') console.error(`Port ${PORT} is already in use. Close the other server or run: PORT=3000 node server.js`);
  else console.error(err);
  process.exit(1);
});

process.on('uncaughtException', (e) => console.error('uncaught:', e));

server.listen(PORT, HOST, () => {
  console.log('VOX Parkour server running:');
  console.log('  Local:   http://localhost:' + PORT);
  Object.values(os.networkInterfaces()).flat().forEach((i) => {
    if (i && i.family === 'IPv4' && !i.internal) console.log('  Network: http://' + i.address + ':' + PORT + '   <- share this with friends on the same wifi');
  });
});

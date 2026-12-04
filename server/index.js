import express from 'express';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';
import { GameManager } from './gameEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.resolve(__dirname, '../dist');

export function createEditPartyServer() {
  const app = express();
  app.use(express.json());

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });
  const manager = new GameManager();

  function getLanAddress() {
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
      for (const net of nets[name] || []) {
        if (net.family === 'IPv4' && !net.internal) {
          return net.address;
        }
      }
    }
    return null;
  }

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: manager.rooms.size, lanIp: getLanAddress() });
  });

  app.get('/api/qr', async (req, res) => {
    try {
      const url = String(req.query.url || 'http://localhost:3000');
      const svg = await QRCode.toString(url, {
        type: 'svg',
        margin: 1,
        color: { dark: '#f5f5f4', light: '#00000000' },
      });
      res.type('image/svg+xml').send(svg);
    } catch {
      res.status(500).send('');
    }
  });

  wss.on('connection', (ws) => {
    let boundRoom = null;
    let boundSessionId = null;

    const sendError = (message) => {
      if (ws.readyState === 1) {
        ws.send(JSON.stringify({ type: 'error', message }));
      }
    };

    ws.on('message', async (raw) => {
      let msg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      try {
        switch (msg.type) {
          case 'room:create': {
            const sessionId = String(msg.sessionId || '').trim();
            if (!sessionId) return sendError('Sessione non valida.');
            const { room } = manager.createRoom({
              hostName: msg.name,
              sessionId,
            });
            room.sockets.set(sessionId, ws);
            boundRoom = room;
            boundSessionId = sessionId;
            manager.broadcastRoomState(room);
            break;
          }

          case 'room:join': {
            const sessionId = String(msg.sessionId || '').trim();
            const room = manager.getRoom(msg.code);
            if (!room) return sendError(`Stanza "${String(msg.code || '').toUpperCase()}" non trovata.`);
            if (!sessionId) return sendError('Sessione non valida.');

            manager.addOrReconnectPlayer(room, {
              name: msg.name,
              sessionId,
              ws,
            });
            boundRoom = room;
            boundSessionId = sessionId;
            manager.broadcastRoomState(room);
            break;
          }

          case 'room:leave': {
            if (boundRoom && boundSessionId && boundRoom.phase === 'lobby') {
              boundRoom.players = boundRoom.players.filter((p) => p.sessionId !== boundSessionId);
              boundRoom.sockets.delete(boundSessionId);
              if (boundRoom.hostSessionId === boundSessionId && boundRoom.players.length > 0) {
                const nextHost = boundRoom.players.find((p) => !p.isBot) || boundRoom.players[0];
                boundRoom.hostSessionId = nextHost.sessionId;
              }
              manager.broadcastRoomState(boundRoom);
            }
            boundRoom = null;
            break;
          }

          case 'lobby:add_bots': {
            if (!boundRoom) return;
            manager.addBots(boundRoom, boundSessionId, Number(msg.count) || 1, Boolean(msg.fillTo));
            break;
          }

          case 'lobby:clear_bots': {
            if (!boundRoom) return;
            manager.clearBots(boundRoom, boundSessionId);
            break;
          }

          case 'lobby:kick': {
            if (!boundRoom) return;
            manager.removePlayer(boundRoom, boundSessionId, msg.playerId);
            break;
          }

          case 'lobby:settings': {
            if (!boundRoom) return;
            manager.updateSettings(boundRoom, boundSessionId, msg.settings || {});
            break;
          }

          case 'lobby:add_custom_category': {
            if (!boundRoom) return;
            manager.addCustomCategory(boundRoom, msg.category || {});
            break;
          }

          case 'lobby:remove_custom_category': {
            if (!boundRoom) return;
            manager.removeCustomCategory(boundRoom, boundSessionId, msg.categoryId);
            break;
          }

          case 'game:start': {
            if (!boundRoom) return;
            manager.startTournament(boundRoom, boundSessionId);
            break;
          }

          case 'game:typing': {
            if (!boundRoom) return;
            manager.handleLiveTyping(boundRoom, boundSessionId, msg.text);
            break;
          }

          case 'game:submit': {
            if (!boundRoom) return;
            await manager.submitAnswer(boundRoom, boundSessionId, msg.text);
            break;
          }

          case 'game:contest': {
            if (!boundRoom) return;
            manager.voteContestClip(boundRoom, boundSessionId);
            break;
          }

          case 'game:back_to_lobby': {
            if (!boundRoom) return;
            manager.returnToLobby(boundRoom, boundSessionId);
            break;
          }

          default:
            break;
        }
      } catch (err) {
        sendError(err?.message || 'Errore imprevisto.');
      }
    });

    ws.on('close', () => {
      if (boundRoom && boundSessionId) {
        manager.handleDisconnect(boundRoom, boundSessionId, ws);
      }
    });
  });

  // Serve built frontend in production
  app.use(express.static(distPath));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/ws')) {
      return next();
    }
    res.sendFile(path.join(distPath, 'index.html'), (err) => {
      if (err) {
        res.status(200).send('Edit Party API Server Running. Run `npm run build` or open Vite dev server.');
      }
    });
  });

  return { app, server, manager, getLanAddress };
}

// Run directly if invoked via `node server/index.js`
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const PORT = Number(process.env.PORT) || 3000;
  const { server, getLanAddress } = createEditPartyServer();
  server.listen(PORT, '0.0.0.0', () => {
    const lan = getLanAddress();
    console.log(`\n🎬 EDIT PARTY pronto!`);
    console.log(`   Locale:   http://localhost:${PORT}`);
    if (lan) console.log(`   Rete WiFi: http://${lan}:${PORT}`);
  });
}

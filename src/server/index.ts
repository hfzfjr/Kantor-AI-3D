import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { WebSocketServer, type WebSocket } from 'ws';
import { AgyOrchestrator } from './agy-orchestrator.js';
import { getSettings, listEpisodes, listWorkers, RENDERS_DIR } from './db.js';
import { PtyManager, type PtySessionId } from './pty-manager.js';
import { createApiRouter } from './routes.js';
import type { WsClientMessage, WsServerMessage } from '../shared/types.js';
import { initializeWorkspaces } from './workspace-init.js';

initializeWorkspaces();

const app = express();
app.use(express.json({ limit: '5mb' }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

const ptyManager = new PtyManager();
ptyManager.ensureAllSessions();

const clientSubscriptions = new Map<WebSocket, Set<PtySessionId>>();

function broadcast(msg: WsServerMessage): void {
  const payload = JSON.stringify(msg);
  for (const client of wss.clients) {
    if (client.readyState === client.OPEN) {
      client.send(payload);
    }
  }
}

ptyManager.onData((sessionId, data) => {
  const payload = JSON.stringify({ type: 'pty:data', sessionId, data } satisfies WsServerMessage);
  for (const client of wss.clients) {
    if (client.readyState !== client.OPEN) continue;
    const subs = clientSubscriptions.get(client);
    if (subs?.has(sessionId)) {
      client.send(payload);
    }
  }
});

ptyManager.onExit((sessionId, code) => {
  broadcast({ type: 'pty:exit', sessionId, code });
});

wss.on('connection', (ws) => {
  clientSubscriptions.set(ws, new Set());
  ws.send(
    JSON.stringify({
      type: 'snapshot',
      workers: listWorkers(),
      episodes: listEpisodes(),
      settings: getSettings(),
    } satisfies WsServerMessage),
  );

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString('utf8')) as WsClientMessage;
      if (msg.type === 'pty:attach') {
        const sid = msg.sessionId as PtySessionId;
        clientSubscriptions.get(ws)?.add(sid);
        ws.send(
          JSON.stringify({
            type: 'pty:history',
            sessionId: sid,
            data: ptyManager.getHistory(sid),
          } satisfies WsServerMessage),
        );
      } else if (msg.type === 'pty:input') {
        ptyManager.writeInput(msg.sessionId as PtySessionId, msg.data);
      } else if (msg.type === 'pty:resize') {
        ptyManager.resize(msg.sessionId as PtySessionId, msg.cols, msg.rows);
      }
    } catch {
      // Ignore malformed WS packets
    }
  });

  ws.on('close', () => {
    clientSubscriptions.delete(ws);
  });
});

const orchestrator = new AgyOrchestrator(ptyManager, broadcast);
app.use('/api', createApiRouter(orchestrator, broadcast));
app.use('/media/renders', express.static(RENDERS_DIR));

const webDistDir = path.resolve(process.cwd(), 'dist', 'web');
if (fs.existsSync(webDistDir)) {
  app.use(express.static(webDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/media') || req.path.startsWith('/ws')) {
      return next();
    }
    res.sendFile(path.join(webDistDir, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.send('Kantor AI 3D backend is running. Run `npm run build` or `npm run dev` for frontend.');
  });
}

const port = Number(process.env.PORT || 3000);
server.listen(port, '0.0.0.0', () => {
  console.log(`[kantor-ai-3d] Server listening on http://0.0.0.0:${port}`);
});

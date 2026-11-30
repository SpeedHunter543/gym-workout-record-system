/**
 * Frontend web server (Node.js).
 * - serves the production React build from ./dist
 * - reverse-proxies /api (REST) and /socket.io (WebSockets) to the API container
 * Runs as its own container, so the system is distributed across machines.
 */
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createProxyMiddleware } from 'http-proxy-middleware';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const API_URL = process.env.API_URL || 'http://localhost:4000';

const app = express();
app.disable('x-powered-by');

const apiProxy = createProxyMiddleware({ target: API_URL, changeOrigin: true, pathFilter: '/api' });
const wsProxy = createProxyMiddleware({ target: API_URL, changeOrigin: true, ws: true, pathFilter: '/socket.io' });
app.use(apiProxy);
app.use(wsProxy);

const dist = path.join(__dirname, 'dist');
app.use(express.static(dist, { maxAge: '1h', index: false }));
app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));

const server = app.listen(PORT, () => console.log(`[web] http://localhost:${PORT}  ->  API ${API_URL}`));
server.on('upgrade', wsProxy.upgrade);

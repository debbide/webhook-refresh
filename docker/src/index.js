const express = require('express');
const { WebSocketServer } = require('ws');
const http = require('http');

const PORT = process.env.PORT || 3000;

let latestRefresh = null;

const app = express();
app.use(express.json());

// CORS
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    next();
});

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: Date.now(), clients: clients.size });
});

// Poll endpoint
app.get('/poll', (req, res) => {
    const since = parseInt(req.query.since) || 0;
    if (latestRefresh && parseInt(latestRefresh.id) > since) {
        console.log(`[Poll] Returning refresh: ${latestRefresh.id}, since: ${since}`);
        return res.json(latestRefresh);
    }
    res.json({ type: 'none' });
});

// Webhook endpoint
app.post('/webhook', (req, res) => {
    const { url, match = 'exact' } = req.body;
    if (!url) return res.status(400).json({ error: 'url is required' });

    latestRefresh = {
        type: 'refresh',
        url,
        match,
        id: Date.now().toString(),
        time: Date.now()
    };

    broadcast(JSON.stringify(latestRefresh));
    res.json({ success: true, ...latestRefresh, clientsNotified: clients.size });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const clients = new Set();

wss.on('connection', (ws) => {
    clients.add(ws);
    ws.send(JSON.stringify({ type: 'connected', timestamp: Date.now() }));
    ws.on('close', () => clients.delete(ws));
    ws.on('error', () => clients.delete(ws));
});

function broadcast(message) {
    for (const client of clients) {
        if (client.readyState === 1) {
            try { client.send(message); } catch { clients.delete(client); }
        }
    }
}

server.listen(PORT, () => console.log(`Server running on port ${PORT}`));

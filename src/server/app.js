import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import path from 'path';
import fs from 'fs/promises';
import emitter from '../utils/emitter.js';
import { getDb } from '../db/connection.js';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: { origin: "*" }
});

app.use(cors());
app.use(express.static(path.join(process.cwd(), 'src/public')));

// Dashboard endpoint
app.get('/', (req, res) => {
    res.sendFile(path.join(process.cwd(), 'src/public', 'index.html'));
});

// Broadcast events from the Node.js backend to the Socket.io frontend
emitter.on('whatsapp_message', (data) => io.emit('whatsapp_message', data));
emitter.on('agent_thought', (data) => io.emit('agent_thought', data));
emitter.on('tool_execution', (data) => io.emit('tool_execution', data));
emitter.on('system_log', (data) => io.emit('system_log', data));

export function startWebServer() {
    const PORT = process.env.PORT || 3000;
    httpServer.listen(PORT, () => {
        console.log(`Narayan Web Dashboard running on http://localhost:${PORT}`);
        emitter.emit('system_log', { message: `Web Server initialized on port ${PORT}` });
    });
}

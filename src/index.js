import './config/env.js';
import { startWhatsAppClient } from './services/whatsapp.js';
import { initScheduler } from './services/scheduler.js';
import { startWebServer } from './server/app.js';

process.on('uncaughtException', (err) => {
    console.error('Fatal: Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('Fatal: Unhandled Rejection at:', promise, 'reason:', reason);
});

console.log('Starting Project Narayan...');

try {
    startWebServer();
    initScheduler();
    startWhatsAppClient();
} catch (error) {
    console.error('Failed to start WhatsApp client:', error);
}

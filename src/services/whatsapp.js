import pkg from 'whatsapp-web.js';
const { Client, LocalAuth, MessageMedia } = pkg;
import qrcode from 'qrcode-terminal';
import { getUserTier, getOwnerWhatsAppId, allowedRoots } from '../config/env.js';
import fs from 'fs/promises';
import path from 'path';
import { AgentCore } from '../agent/core.js';
import emitter from '../utils/emitter.js';
import { saveSharedLink } from '../tools/links.js';
import { transcribeAudio } from './transcribe.js';

export const startWhatsAppClient = () => {
    const client = new Client({
        authStrategy: new LocalAuth(),
        puppeteer: {
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        }
    });

    client.on('qr', (qr) => {
        console.log('Scan this QR code in WhatsApp to log in:');
        qrcode.generate(qr, { small: true });
    });

    client.on('ready', () => {
        console.log('WhatsApp Client is ready - Narayan is online ✅');
    });

    emitter.on('send_whatsapp_media', async (data) => {
        try {
            // First, make sure we just have the raw number (e.g. 919911257866)
            const rawNumber = data.userId.replace('@c.us', '').replace('+', '').trim();

            let chatId = data.userId; // Default to provided ID if resolution fails

            // If it's just a phone number, resolve the actual WhatsApp serialized ID (LID or c.us string)
            if (!data.userId.includes('@g.us') && !data.userId.includes('@lid')) {
                const resolvedId = await client.getNumberId(rawNumber);
                if (resolvedId) {
                    chatId = resolvedId._serialized;
                } else {
                    console.warn(`[Media Send] WhatsApp could not find a registered account for number: ${rawNumber}. Attempting raw ID.`);
                }
            }

            const media = MessageMedia.fromFilePath(data.absolutePath);
            await client.sendMessage(chatId, media, { caption: data.caption || '' });
            console.log(`Successfully sent media ${data.absolutePath} to ${chatId}`);
        } catch (error) {
            console.error(`Failed to send WhatsApp media to ${data.userId}:`, error);
        }
    });

    emitter.on('send_whatsapp_text', async (data) => {
        try {
            // First, make sure we just have the raw number (e.g. 919911257866)
            const rawNumber = data.number.replace('@c.us', '').replace('+', '').trim();

            // Resolve the actual WhatsApp serialized ID (LID or c.us string)
            const resolvedId = await client.getNumberId(rawNumber);

            if (!resolvedId) {
                throw new Error(`WhatsApp could not find a registered account for number: ${rawNumber}`);
            }

            const chatId = resolvedId._serialized;
            await client.sendMessage(chatId, data.text + '\u200B'); // Zero-width space identifies it as an AI message
            console.log(`Successfully sent proactive text to ${chatId}`);
            if (data.callback) data.callback(true, null);
        } catch (error) {
            console.error(`Failed to send proactive WhatsApp text to ${data.number}:`, error);
            if (data.callback) data.callback(false, error.message);
        }
    });

    client.on('message_create', async (message) => {
        // Prevent infinite loops when the bot replies to itself (we append a zero-width space to bot responses)
        if (message.body.endsWith('\u200B') || message.body.startsWith('Narayan:')) {
            return;
        }

        // Since Narayan IS the owner's WhatsApp, skip all outgoing messages (owner typing manually)
        if (message.fromMe) {
            return;
        }

        const sender = message.from;
        console.log(`Received message from (raw): ${sender}`);

        // --- RESOLVE ACTUAL PHONE NUMBER ---
        // WhatsApp now uses LID format (e.g. 95091179937855@lid) instead of phone@c.us.
        // We need to resolve the actual phone number from the Contact object for tier matching.
        let phoneNumber = sender;
        try {
            const contact = await message.getContact();
            if (contact && contact.number) {
                phoneNumber = contact.number + '@c.us';
                console.log(`[Access Control] Resolved LID ${sender} -> Phone: ${contact.number}`);
            }
        } catch (e) {
            console.log(`[Access Control] Could not resolve contact for ${sender}, using raw ID.`);
        }

        // --- TIER-BASED ACCESS CONTROL ---
        const tier = getUserTier(phoneNumber);
        console.log(`[Access Control] Sender: ${sender} | Phone: ${phoneNumber} | Tier: ${tier}`);
        emitter.emit('whatsapp_message', { sender: sender, message: message.body, tier: tier });

        let messageText = message.body;

        if (message.hasMedia) {
            try {
                const media = await message.downloadMedia();
                if (media) {
                    const downloadsDir = path.join(allowedRoots[0] || process.cwd(), 'Downloads');
                    await fs.mkdir(downloadsDir, { recursive: true });
                    const extension = media.mimetype ? media.mimetype.split('/')[1].split(';')[0] : 'bin';
                    const filename = media.filename || `media_${message.timestamp}.${extension}`;
                    const absolutePath = path.join(downloadsDir, filename);

                    await fs.writeFile(absolutePath, media.data, 'base64');

                    // --- VOICE MESSAGE TRANSCRIPTION ---
                    const isVoice = media.mimetype && (media.mimetype.includes('audio/ogg') || media.mimetype.includes('audio/mpeg') || media.mimetype.includes('audio'));
                    if (isVoice) {
                        console.log(`[Voice] Detected voice message. Transcribing...`);
                        try {
                            const transcript = await transcribeAudio(absolutePath);
                            messageText = `[System: The user sent a voice message. Transcription: "${transcript}"]`;
                            console.log(`[Voice] Transcription complete.`);
                        } catch (transcribeErr) {
                            console.error(`[Voice] Transcription failed: ${transcribeErr.message}`);
                            messageText += `\n[System: User sent a voice message but transcription failed: ${transcribeErr.message}]`;
                        }
                    } else {
                        messageText += `\n[System: User attached a file. It has been saved locally at: ${absolutePath}]`;
                    }
                    console.log(`Saved media to ${absolutePath}`);
                }
            } catch (error) {
                console.error('Failed to download media:', error);
                messageText += `\n[System: User attached a file, but it failed to download.]`;
            }
        }

        // --- URL INTERCEPTION MIDDLEWARE (only for OWNER and FAMILY) ---
        if (tier === 'OWNER' || tier === 'FAMILY') {
            const urlRegex = /(https?:\/\/[^\s]+)/g;
            const urlsFound = messageText.match(urlRegex);

            if (urlsFound && urlsFound.length > 0) {
                console.log(`[Link Scrape] Found ${urlsFound.length} URLs in the message. Processing in background...`);
                for (const url of urlsFound) {
                    try {
                        const linkData = await saveSharedLink(sender, url, messageText);
                        const scrapeSnippet = linkData.message || "Saved to vault.";
                        messageText += `\n[System Auto-Scrape: The user just shared the link ${url}. I automatically scanned its metadata in the background and placed it in my vault. Scrape Result: ${scrapeSnippet}]`;
                    } catch (scrapeErr) {
                        console.log(`[Link Scrape] Failed to auto-scrape ${url}: ${scrapeErr.message}`);
                        messageText += `\n[System Note: The user shared a link, but I could not scrape its metadata natively. Treat it as a raw string.]`;
                    }
                }
            }
        }

        // --- PROCESS MESSAGE WITH TIER ---
        const reply = await AgentCore.processMessage(sender, messageText, tier);

        // Send reply back to the caller
        await client.sendMessage(message.from, reply + '\u200B');

        // --- AUTO-FORWARD TO OWNER (for anyone who is NOT the owner) ---
        if (tier !== 'OWNER') {
            const ownerWaId = getOwnerWhatsAppId();
            const tierLabel = tier === 'FAMILY' ? '👨‍👩‍👦 Family' : '👤 Unknown';
            const forwardText = `🔔 *[Narayan Alert]*\n` +
                `${tierLabel} member messaged your WhatsApp.\n\n` +
                `*From:* ${sender}\n` +
                `*Their Message:* ${message.body}\n` +
                `*My Reply:* ${reply}`;

            try {
                await client.sendMessage(ownerWaId, forwardText + '\u200B');
                console.log(`[Forwarding] Forwarded ${tier} message from ${sender} to OWNER.`);
            } catch (fwdErr) {
                console.error(`[Forwarding] Failed to forward to owner:`, fwdErr);
            }
        }
    });

    client.initialize();
};

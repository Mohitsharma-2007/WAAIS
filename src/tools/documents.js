import fs from 'fs/promises';
import path from 'path';
import { isPathAllowed } from '../config/env.js';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import emitter from '../utils/emitter.js';
import { getDb, getHistory } from '../db/connection.js';

import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');
const PDFDocument = require('pdfkit');
const mammoth = require('mammoth');
const { marked } = require('marked');
const puppeteer = require('puppeteer');

function resolveAgentPath(targetPath) {
    if (/^[a-zA-Z]:/.test(targetPath)) return path.resolve(targetPath);
    const cleanPath = targetPath.replace(/^[\/\\]+/, '');
    let relative = cleanPath;
    if (relative.startsWith('workspace/')) relative = relative.substring(10);
    if (relative.startsWith('workspace\\')) relative = relative.substring(10);
    if (relative.startsWith('tmp/')) relative = relative.substring(4);
    if (relative.startsWith('tmp\\')) relative = relative.substring(4);
    return path.resolve(process.cwd(), relative);
}

export const documentDeclarations = [
    {
        name: "read_pdf",
        description: "Extract raw text from a local PDF file.",
        parameters: { type: "object", properties: { target_path: { type: "string" } }, required: ["target_path"] }
    },
    {
        name: "read_docx",
        description: "Extract raw text from a local Word (.docx) document.",
        parameters: { type: "object", properties: { target_path: { type: "string" } }, required: ["target_path"] }
    },
    {
        name: "create_pdf",
        description: "Generate a beautifully styled PDF document at the specified path. Content can be heavily structured text.",
        parameters: { type: "object", properties: { target_path: { type: "string" }, title: { type: "string" }, content: { type: "string", description: "The text body to write into the PDF" } }, required: ["target_path", "title", "content"] }
    },
    {
        name: "create_docx",
        description: "Generate a native Microsoft Word (.docx) document at the specified path.",
        parameters: { type: "object", properties: { target_path: { type: "string" }, title: { type: "string" }, content: { type: "string", description: "The text body to write into the Docx" } }, required: ["target_path", "title", "content"] }
    },
    {
        name: "send_file_to_user",
        description: "Pushes a local file (PDF, Image, Document) directly to a WhatsApp chat. If the user asks you to send a file to someone else (e.g. Mummy), provide their phone_number.",
        parameters: {
            type: "object",
            properties: {
                target_path: { type: "string" },
                caption: { type: "string" },
                phone_number: { type: "string", description: "Optional. The destination phone number to send to (e.g. 919711378315). If omitted, sends back to the user who asked." }
            },
            required: ["target_path"]
        }
    },
    {
        name: "export_chat_summary",
        description: "Reads recent chat history and user facts, compiles an executive summary PDF, and pushes it directly to the user.",
        parameters: { type: "object", properties: {}, required: [] }
    }
];

export async function readPdf(targetPath) {
    targetPath = resolveAgentPath(targetPath);
    if (!isPathAllowed(targetPath)) throw new Error(`Access denied: ${targetPath}`);
    try {
        const dataBuffer = await fs.readFile(targetPath);
        const data = await pdfParse(dataBuffer);
        return { text: data.text, numpages: data.numpages, info: data.info };
    } catch (e) { throw new Error(`Failed to read PDF: ${e.message}`); }
}

export async function readDocx(targetPath) {
    targetPath = resolveAgentPath(targetPath);
    if (!isPathAllowed(targetPath)) throw new Error(`Access denied: ${targetPath}`);
    try {
        const result = await mammoth.extractRawText({ path: targetPath });
        return { text: result.value, messages: result.messages };
    } catch (e) { throw new Error(`Failed to read DOCX: ${e.message}`); }
}

export async function createPdf(targetPath, title, content) {
    targetPath = resolveAgentPath(targetPath);
    if (!isPathAllowed(targetPath)) throw new Error(`Access denied: ${targetPath}`);
    try {
        await fs.mkdir(path.dirname(targetPath), { recursive: true });

        // Convert Markdown to HTML
        const htmlContent = marked.parse(content);

        // Build the full HTML structure with GitHub Markdown CSS
        const fullHtml = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>${title}</title>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/github-markdown-css/5.5.1/github-markdown.min.css">
    <style>
        body {
            box-sizing: border-box;
            min-width: 200px;
            max-width: 980px;
            margin: 0 auto;
            padding: 45px;
        }
        .markdown-body {
            font-family: -apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif,"Apple Color Emoji","Segoe UI Emoji";
        }
        .header-brand {
            text-align: center;
            border-bottom: 2px solid #eaecef;
            padding-bottom: 20px;
            margin-bottom: 30px;
        }
        .header-brand h1 {
            color: #00ff41;
            margin: 0 0 10px 0;
            border-bottom: none;
        }
        .header-brand p {
            color: #8b949e;
            margin: 0;
            font-size: 14px;
        }
    </style>
</head>
<body class="markdown-body">
    <div class="header-brand">
        <h1>${title}</h1>
        <p>Generated by Project Narayan</p>
    </div>
    ${htmlContent}
</body>
</html>`;

        const browser = await puppeteer.launch({
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        const page = await browser.newPage();

        // Load the HTML content
        await page.setContent(fullHtml, { waitUntil: 'networkidle0' });
        await page.emulateMediaType('screen');

        // Generate PDF
        await page.pdf({
            path: targetPath,
            format: 'A4',
            printBackground: true,
            margin: { top: '20px', right: '20px', bottom: '20px', left: '20px' }
        });

        await browser.close();
        return { status: "success", absolute_path: targetPath };
    } catch (e) { throw new Error(`Failed to create PDF via Puppeteer: ${e.message}`); }
}

export async function createDocx(targetPath, title, content) {
    targetPath = resolveAgentPath(targetPath);
    if (!isPathAllowed(targetPath)) throw new Error(`Access denied: ${targetPath}`);
    try {
        await fs.mkdir(path.dirname(targetPath), { recursive: true });

        const doc = new Document({
            sections: [{
                properties: {},
                children: [
                    new Paragraph({
                        text: title,
                        heading: "Heading1"
                    }),
                    new Paragraph({
                        text: "Generated by Project Narayan",
                        style: "Intense Quote"
                    }),
                    new Paragraph({
                        children: [new TextRun(content)]
                    })
                ],
            }]
        });

        const buffer = await Packer.toBuffer(doc);
        await fs.writeFile(targetPath, buffer);
        return { status: "success", absolute_path: targetPath };
    } catch (e) { throw new Error(`Failed to create DOCX: ${e.message}`); }
}

export async function sendFileToUser(userId, targetPath, caption, phoneNumber) {
    targetPath = resolveAgentPath(targetPath);
    if (!isPathAllowed(targetPath)) throw new Error(`Access denied: ${targetPath}`);
    try {
        await fs.access(targetPath);
        // If a phone number was requested, use it as the target ID. Otherwise default to the caller's ID.
        const targetNumber = phoneNumber || userId;
        emitter.emit('send_whatsapp_media', { userId: targetNumber, absolutePath: targetPath, caption });
        return { status: "success", message: `Requested to send ${targetPath} over WhatsApp to ${targetNumber}.` };
    } catch (e) { throw new Error(`Failed to stage file for sending: ${e.message}`); }
}

export async function exportChatSummary(userId) {
    try {
        // Fetch Memory
        const db = await getDb();
        let memorySnapshot = "No core memory recorded.";
        try {
            const rows = await db.all('SELECT category, fact FROM core_memory WHERE user_id = ? ORDER BY timestamp DESC LIMIT 10', [userId]);
            if (rows.length > 0) {
                memorySnapshot = rows.map(r => `- [${r.category}] ${r.fact}`).join('\n');
            }
        } catch (e) { } // table might not exist

        // Fetch Recent Chat
        const history = await getHistory(userId, 50); // get last 50 parts
        let chatContext = history.map(h => `${h.role.toUpperCase()}: ${h.parts.map(p => p.text || '[Function/Media]').join(' ')}`).join('\n\n');

        const summaryContent = `
--- CORE MEMORY (USER FACTS) ---
${memorySnapshot}

--- RECENT CONVERSATION LOG ---
${chatContext}
        `;

        const downloadsDir = path.resolve(process.cwd(), 'Downloads');
        await fs.mkdir(downloadsDir, { recursive: true });
        const filePath = path.join(downloadsDir, `Narayan_Summary_${Date.now()}.pdf`);

        await createPdf(filePath, "Narayan Executive Summary", summaryContent);

        emitter.emit('send_whatsapp_media', {
            userId,
            absolutePath: filePath,
            caption: 'Here is the generated Chat Summary and Memory Log in PDF format!'
        });

        return { status: "success", absolute_path: filePath, message: "Summary generated and pushed to WhatsApp." };
    } catch (e) { throw new Error(`Failed to export summary: ${e.message}`); }
}

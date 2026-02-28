import { google } from 'googleapis';
import { oAuth2Client, authorize } from '../services/googleAuth.js';

// Lazy initialize the Gmail API client
let gmail;
async function getGmailClient() {
    if (!gmail) {
        const isAuth = await authorize();
        if (!isAuth) {
            throw new Error("Google account is not authorized. The user must run scripts/auth-google.js first.");
        }
        gmail = google.gmail({ version: 'v1', auth: oAuth2Client });
    }
    return gmail;
}

export const gmailDeclarations = [
    {
        name: "search_emails",
        description: "Search for emails in the user's Gmail using standard Gmail query syntax.",
        parameters: {
            type: "object",
            properties: {
                query: {
                    type: "string",
                    description: "The Gmail search query (e.g., 'is:unread', 'from:boss@example.com')."
                },
                maxResults: {
                    type: "integer",
                    description: "Maximum number of results to return (default 5, max 10)."
                }
            },
            required: ["query"]
        }
    },
    {
        name: "read_email",
        description: "Read the full content of a specific email message using its message ID.",
        parameters: {
            type: "object",
            properties: {
                messageId: {
                    type: "string",
                    description: "The unique ID of the email message to read."
                }
            },
            required: ["messageId"]
        }
    },
    {
        name: "send_email",
        description: "Send a new email message.",
        parameters: {
            type: "object",
            properties: {
                to: { type: "string", description: "Recipient email address." },
                subject: { type: "string", description: "Email subject." },
                body: { type: "string", description: "Plain text email body." }
            },
            required: ["to", "subject", "body"]
        }
    },
    {
        name: "reply_to_email",
        description: "Reply to an existing email message.",
        parameters: {
            type: "object",
            properties: {
                messageId: { type: "string", description: "The ID of the message to reply to." },
                body: { type: "string", description: "Plain text reply body." }
            },
            required: ["messageId", "body"]
        }
    },
    {
        name: "create_draft",
        description: "Create a draft email without sending it.",
        parameters: {
            type: "object",
            properties: {
                to: { type: "string", description: "Recipient email address." },
                subject: { type: "string", description: "Email subject." },
                body: { type: "string", description: "Plain text email body." }
            },
            required: ["to", "subject", "body"]
        }
    }
];

export async function searchEmails(query, maxResults = 5) {
    const client = await getGmailClient();
    try {
        const res = await client.users.messages.list({
            userId: 'me',
            q: query,
            maxResults: Math.min(maxResults, 10)
        });

        const messages = res.data.messages || [];
        if (messages.length === 0) return { message: "No emails found matching the query." };

        // Fetch snippet for each message to give some quick context
        const results = await Promise.all(messages.map(async (msg) => {
            const detail = await client.users.messages.get({
                userId: 'me',
                id: msg.id,
                format: 'metadata',
                metadataHeaders: ['Subject', 'From', 'Date']
            });
            const headers = detail.data.payload.headers;
            return {
                id: msg.id,
                subject: headers.find(h => h.name === 'Subject')?.value || '(No Subject)',
                from: headers.find(h => h.name === 'From')?.value || '(Unknown)',
                date: headers.find(h => h.name === 'Date')?.value || '',
                snippet: detail.data.snippet
            };
        }));

        return { count: results.length, emails: results };
    } catch (error) {
        throw new Error(`Failed to search emails: ${error.message}`);
    }
}

export async function readEmail(messageId) {
    const client = await getGmailClient();
    try {
        const res = await client.users.messages.get({
            userId: 'me',
            id: messageId,
            format: 'full'
        });

        const payload = res.data.payload;
        const headers = payload.headers;

        let body = '';
        if (payload.parts) {
            // Very naive body extraction (prefer text/plain)
            const textPart = payload.parts.find(p => p.mimeType === 'text/plain');
            if (textPart && textPart.body && textPart.body.data) {
                body = Buffer.from(textPart.body.data, 'base64').toString('utf8');
            } else if (payload.parts[0]?.body?.data) {
                body = Buffer.from(payload.parts[0].body.data, 'base64').toString('utf8');
            }
        } else if (payload.body && payload.body.data) {
            body = Buffer.from(payload.body.data, 'base64').toString('utf8');
        }

        return {
            id: messageId,
            subject: headers.find(h => h.name === 'Subject')?.value || '',
            from: headers.find(h => h.name === 'From')?.value || '',
            to: headers.find(h => h.name === 'To')?.value || '',
            date: headers.find(h => h.name === 'Date')?.value || '',
            body: body
        };
    } catch (error) {
        throw new Error(`Failed to read email: ${error.message}`);
    }
}

function makeEmail(to, subject, body, threadId = undefined, messageId = undefined) {
    let email = [
        `To: ${to}`,
        `Subject: ${subject}`,
        `MIME-Version: 1.0`,
        `Content-Type: text/plain; charset="utf-8"`,
    ];

    if (threadId && messageId) {
        email.push(`In-Reply-To: ${messageId}`);
        email.push(`References: ${messageId}`);
    }

    email.push('', body);

    const raw = Buffer.from(email.join('\n'))
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

    return raw;
}

export async function sendEmail(to, subject, body) {
    const client = await getGmailClient();
    try {
        const raw = makeEmail(to, subject, body);
        const res = await client.users.messages.send({
            userId: 'me',
            requestBody: { raw }
        });
        return { status: "success", messageId: res.data.id };
    } catch (error) {
        throw new Error(`Failed to send email: ${error.message}`);
    }
}

export async function replyToEmail(messageId, body) {
    const client = await getGmailClient();
    try {
        // Fetch original message to get threadId, subject, and sender
        const orig = await client.users.messages.get({
            userId: 'me',
            id: messageId,
            format: 'metadata',
            metadataHeaders: ['Subject', 'From', 'Message-ID']
        });

        const headers = orig.data.payload.headers;
        const to = headers.find(h => h.name === 'From')?.value;
        const originalSubject = headers.find(h => h.name === 'Subject')?.value || '';
        const rfMessageId = headers.find(h => h.name === 'Message-ID')?.value || '';

        let subject = originalSubject;
        if (!subject.toLowerCase().startsWith('re:')) {
            subject = 'Re: ' + subject;
        }

        const raw = makeEmail(to, subject, body, orig.data.threadId, rfMessageId);

        const res = await client.users.messages.send({
            userId: 'me',
            requestBody: { raw, threadId: orig.data.threadId }
        });

        return { status: "success", messageId: res.data.id, threadId: res.data.threadId };
    } catch (error) {
        throw new Error(`Failed to reply to email: ${error.message}`);
    }
}

export async function createDraft(to, subject, body) {
    const client = await getGmailClient();
    try {
        const raw = makeEmail(to, subject, body);
        const res = await client.users.drafts.create({
            userId: 'me',
            requestBody: { message: { raw } }
        });
        return { status: "success", draftId: res.data.id };
    } catch (error) {
        throw new Error(`Failed to create draft: ${error.message}`);
    }
}

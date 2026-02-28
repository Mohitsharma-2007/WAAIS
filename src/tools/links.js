import { getDb } from '../db/connection.js';
import axios from 'axios';
import * as cheerio from 'cheerio';
import youtubedl from 'youtube-dl-exec';

export const linkDeclarations = [
    {
        name: "save_shared_link",
        description: "Scrapes metadata from a URL (e.g., Instagram Reels, YouTube, Articles) and saves it into long-term memory. Use this whenever the user shares a link.",
        parameters: {
            type: "object",
            properties: {
                url: { type: "string", description: "The full HTTP URL shared by the user." },
                user_context: { type: "string", description: "Any context the user provided with the link (e.g., 'Look at this dog')." }
            },
            required: ["url", "user_context"]
        }
    },
    {
        name: "search_saved_links",
        description: "Searches the saved links vault for previously shared URLs based on a search query.",
        parameters: {
            type: "object",
            properties: {
                query: { type: "string", description: "The search term to look for in title, description, or user context." }
            },
            required: ["query"]
        }
    }
];

async function initializeLinksTable(db) {
    await db.exec(`
        CREATE TABLE IF NOT EXISTS saved_links (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            url TEXT NOT NULL,
            title TEXT,
            description TEXT,
            user_context TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
}

export async function saveSharedLink(userId, url, userContext) {
    const db = await getDb();
    await initializeLinksTable(db);

    let title = "Unknown Title";
    let description = "No description available.";

    try {
        const isSocialMedia = url.includes('instagram.com') ||
            url.includes('youtube.com') ||
            url.includes('youtu.be') ||
            url.includes('tiktok.com') ||
            url.includes('twitter.com') ||
            url.includes('x.com');

        if (isSocialMedia) {
            console.log(`[Link Scraper] Deploying yt-dlp for deep extraction on: ${url}`);
            const output = await youtubedl(url, {
                dumpJson: true,
                noWarnings: true,
                skipDownload: true,
            });

            // Extract deep metadata from the JSON dump
            title = output.title || output.fulltitle || "Extracted Media";
            const uploader = output.uploader || output.channel || "Unknown Creator";
            const rawDescription = output.description || output.caption || "";

            // Limit description to prevent SQLite/LLM bloat
            description = `[Creator: ${uploader}] ${rawDescription.substring(0, 500)}...`;

        } else {
            console.log(`[Link Scraper] Using Cheerio for generic HTML scrape on: ${url}`);
            const response = await axios.get(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
                },
                timeout: 5000
            });

            const $ = cheerio.load(response.data);
            title = $('meta[property="og:title"]').attr('content') || $('title').text() || title;
            description = $('meta[property="og:description"]').attr('content') || $('meta[name="description"]').attr('content') || description;
        }

    } catch (e) {
        console.warn(`Could not scrape metadata from ${url}. Saving raw URL anyway. Error: ${e.message}`);
        description = `[Scrape Error: ${e.message}]`;
    }

    try {
        await db.run(
            'INSERT INTO saved_links (user_id, url, title, description, user_context) VALUES (?, ?, ?, ?, ?)',
            [userId, url, title, description, userContext]
        );
        return {
            status: "success",
            message: `Link saved successfully! Metatags parsed - Title: "${title}", Desc Snippet: "${description.substring(0, 50)}..."`
        };
    } catch (e) {
        throw new Error(`Database error saving link: ${e.message}`);
    }
}

export async function searchSavedLinks(userId, query) {
    const db = await getDb();
    await initializeLinksTable(db);

    try {
        const rows = await db.all(
            `SELECT url, title, description, user_context, timestamp 
             FROM saved_links 
             WHERE user_id = ? AND (
                 title LIKE ? OR 
                 description LIKE ? OR 
                 user_context LIKE ? OR 
                 url LIKE ?
             )
             ORDER BY timestamp DESC`,
            [userId, `%${query}%`, `%${query}%`, `%${query}%`, `%${query}%`]
        );

        if (rows.length === 0) return { message: `No saved links found containing '${query}'.` };
        return { results: rows };
    } catch (e) {
        throw new Error(`Failed to search links: ${e.message}`);
    }
}

import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import path from 'path';
import fs from 'fs/promises';

const DB_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DB_DIR, 'database.sqlite');

let dbInstance = null;

export async function initDb() {
    if (dbInstance) return dbInstance;

    try {
        await fs.mkdir(DB_DIR, { recursive: true });
    } catch (e) {
        // ignore if already exists
    }

    dbInstance = await open({
        filename: DB_PATH,
        driver: sqlite3.Database
    });

    await dbInstance.exec(`
        CREATE TABLE IF NOT EXISTS conversations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            message TEXT NOT NULL,
            role TEXT NOT NULL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Create indexes for faster queries
    await dbInstance.exec(`
        CREATE INDEX IF NOT EXISTS idx_user_id ON conversations (user_id);
        CREATE INDEX IF NOT EXISTS idx_timestamp ON conversations (timestamp);
    `);

    return dbInstance;
}

export async function getDb() {
    if (!dbInstance) {
        return await initDb();
    }
    return dbInstance;
}

/**
 * Saves a message to the database
 * @param {string} userId - The WhatsApp ID
 * @param {string} role - 'user' or 'model'
 * @param {string} message - JSON stringified message parts/content
 */
export async function saveMessage(userId, role, message) {
    const db = await getDb();
    await db.run(
        'INSERT INTO conversations (user_id, role, message) VALUES (?, ?, ?)',
        [userId, role, message]
    );
}

/**
 * Retrieves recent history for a user
 * @param {string} userId 
 * @param {number} limit 
 * @returns {Array} Array of history objects shaped for Gemini API
 */
export async function getHistory(userId, limit = 20) {
    const db = await getDb();
    const rows = await db.all(
        'SELECT role, message FROM conversations WHERE user_id = ? ORDER BY id DESC LIMIT ?',
        [userId, limit]
    );

    // Reverse so chronologically ordered
    return rows.reverse().map(row => ({
        role: row.role,
        parts: JSON.parse(row.message)
    }));
}

import { getDb } from '../db/connection.js';

export const memoryDeclarations = [
    {
        name: "store_user_fact",
        description: "Store an important fact about the user for long-term memory. Use this to remember their preferences, names, important dates, or project details.",
        parameters: {
            type: "object",
            properties: {
                fact: { type: "string", description: "The important fact to remember." },
                category: { type: "string", description: "Category of the fact (e.g. 'preference', 'project', 'personal')." }
            },
            required: ["fact", "category"]
        }
    },
    {
        name: "recall_user_facts",
        description: "Recall all stored facts about the user to help inform your responses.",
        parameters: {
            type: "object",
            properties: {},
            required: []
        }
    }
];

export async function storeUserFact(userId, fact, category) {
    const db = await getDb();

    // Ensure table exists on first run
    await db.exec(`
        CREATE TABLE IF NOT EXISTS core_memory (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            category TEXT NOT NULL,
            fact TEXT NOT NULL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    await db.run(
        'INSERT INTO core_memory (user_id, category, fact) VALUES (?, ?, ?)',
        [userId, category, fact]
    );

    return { status: "success", stored_fact: fact };
}

export async function recallUserFacts(userId) {
    const db = await getDb();

    try {
        const rows = await db.all(
            'SELECT category, fact FROM core_memory WHERE user_id = ? ORDER BY timestamp DESC',
            [userId]
        );
        return { facts: rows.length > 0 ? rows : "No facts stored yet." };
    } catch (e) {
        return { facts: "No facts stored yet or table not created." };
    }
}

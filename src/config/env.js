import dotenv from 'dotenv';
import fs from 'fs';

// Load from .env if present
if (fs.existsSync('.env')) {
    dotenv.config();
}

const env = {
    OWNER_NUMBER: process.env.OWNER_NUMBER,
    FAMILY_NUMBERS: process.env.FAMILY_NUMBERS || '',
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    ALLOWED_LOCAL_PATHS: process.env.ALLOWED_LOCAL_PATHS,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/oauth2callback',
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY
};

const missing = Object.entries(env)
    .filter(([key, value]) => !value && key !== 'GEMINI_API_KEY' && key !== 'FAMILY_NUMBERS')
    .map(([key]) => key);

if (missing.length > 0) {
    console.error(`Missing required environment variables: ${missing.join(', ')}`);
    console.error('Please configure them in your .env file. See .env.example for details.');
    process.exit(1);
}

// --- TIER SYSTEM ---
const ownerNumber = env.OWNER_NUMBER.replace('+', '').trim();
const familyNumbers = env.FAMILY_NUMBERS.split(',').map(n => n.trim().replace('+', '')).filter(n => n);

/**
 * Determine the access tier for a given WhatsApp number.
 * @param {string} number - The raw WhatsApp number (e.g. "919911258444@c.us")
 * @returns {"OWNER" | "FAMILY" | "PUBLIC"}
 */
export const getUserTier = (number) => {
    const cleanNumber = number.split('@')[0].replace('+', '');
    if (cleanNumber === ownerNumber) return "OWNER";
    if (familyNumbers.includes(cleanNumber)) return "FAMILY";
    return "PUBLIC";
};

export const getOwnerWhatsAppId = () => `${ownerNumber}@c.us`;

import path from 'path';

// Parse and resolve allowed roots
export const allowedRoots = env.ALLOWED_LOCAL_PATHS.split(',').map(p => path.resolve(p.trim()));

// Helper to strictly validate path boundaries to prevent traversal attacks
export const isPathAllowed = (targetPath) => {
    const resolvedPath = path.resolve(targetPath);

    const isAllowed = allowedRoots.some(root =>
        process.platform === 'win32'
            ? resolvedPath.toLowerCase().startsWith(root.toLowerCase())
            : resolvedPath.startsWith(root)
    );

    console.log(`[PathCheck] Validating '${targetPath}' -> '${resolvedPath}'. AllowedRoots:`, allowedRoots, `-> Result: ${isAllowed}`);
    return isAllowed;
};

export default env;

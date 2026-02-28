import { google } from 'googleapis';
import fs from 'fs/promises';
import path from 'path';
import env from '../config/env.js';

const TOKEN_PATH = path.join(process.cwd(), 'token.json');

// Initialize the OAuth2 client
export const oAuth2Client = new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_REDIRECT_URI
);

/**
 * Loads the saved token if it exists and sets it on the client
 * @returns {Promise<boolean>} True if authorized, false otherwise
 */
export async function authorize() {
    try {
        const tokenStr = await fs.readFile(TOKEN_PATH, 'utf8');
        const token = JSON.parse(tokenStr);
        oAuth2Client.setCredentials(token);

        // Ensure the token refreshes if needed, googleapis handles this automatically
        // when a request is made, as long as refresh_token is present in credentials.

        return true;
    } catch (err) {
        if (err.code !== 'ENOENT') {
            console.error('Error loading token:', err);
        }
        return false;
    }
}

/**
 * Saves the token to disk
 * @param {object} token The credentials token
 */
export async function saveToken(token) {
    await fs.writeFile(TOKEN_PATH, JSON.stringify(token, null, 2));
}

// Ensure the application requests calendar scopes when generating new tokens
export const SCOPES = [
    'https://www.googleapis.com/auth/gmail.modify',
    'https://www.googleapis.com/auth/drive',
    'https://www.googleapis.com/auth/calendar'
];

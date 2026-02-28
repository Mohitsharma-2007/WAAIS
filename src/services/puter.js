import puter from '@heyputer/puter.js';
import env from '../config/env.js';

let puterInitialized = false;

async function initPuter() {
    if (puterInitialized) return;
    if (env.PUTER_AUTH_TOKEN) {
        if (typeof puter.init === 'function') {
            try { await puter.init(env.PUTER_AUTH_TOKEN); } catch (e) { console.error("Puter init failed", e); }
        } else if (typeof puter.signInWithToken === 'function') {
            try { await puter.signInWithToken(env.PUTER_AUTH_TOKEN); } catch (e) { console.error("Puter signin failed", e); }
        }
    } else {
        console.warn("WARNING: PUTER_AUTH_TOKEN is not set in .env");
    }
    puterInitialized = true;
}

/**
 * Generate a response using Puter.js.
 * Note: Puter currently lacks native tool calling (function calling) capabilities APIs.
 * This wrapper simulates the interface expected by AgentCore to prevent crashes,
 * but tools will not be executed.
 */
export async function generateResponse(systemInstruction, history, prompt, tools = []) {
    await initPuter();

    try {
        const messages = [
            { role: "system", content: systemInstruction }
        ];

        for (const msg of history) {
            let role = msg.role === 'model' ? 'assistant' : 'user';
            for (const part of msg.parts) {
                if (part.text) {
                    messages.push({ role, content: part.text });
                }
                // Function calls are ignored because Puter has no mechanism to resolve them natively
            }
        }

        if (typeof prompt === 'string') {
            messages.push({ role: "user", content: prompt });
        }

        console.log(`[Puter.js] Requesting chat completion for ${messages.length} messages...`);

        // Execute via Puter SDK
        const response = await puter.ai.chat(messages, { stream: false });
        const content = response?.message?.content || "";

        return {
            text: () => content,
            functionCalls: () => undefined, // Unimplemented in Puter
            candidates: [{
                content: {
                    parts: [{ text: content }]
                }
            }]
        };

    } catch (error) {
        console.error("Error calling Puter API:", error);
        throw new Error(`Puter Provider Error: ${error.message}`);
    }
}

import { GoogleGenerativeAI } from '@google/generative-ai';
import env from '../config/env.js';

// Initialize the Gemini API client
const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);

// Use the flash model for general queries
const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

/**
 * Generate a response using Gemini 2.5 Flash.
 * @param {string} systemInstruction The system prompt (persona)
 * @param {Array} history Array of previous messages { role: "user" | "model", parts: [{text: "..."}] }
 * @param {Array} tools Array of tool declarations (optional)
 * @returns {Promise<any>} Gemini's response object
 */
export async function generateResponse(systemInstruction, history, prompt, tools = []) {
    try {
        const chatSession = model.startChat({
            history: history,
            systemInstruction: { parts: [{ text: systemInstruction }] },
            tools: tools.length > 0 ? [{ functionDeclarations: tools }] : undefined,
            generationConfig: {
                temperature: 0.7,
                topP: 0.95,
                topK: 64,
                maxOutputTokens: 2048,
            }
        });

        console.log(`[Gemini API] Request payload size: History: ${history?.length || 0} items. Tools: ${tools?.length || 0}`);
        const result = await chatSession.sendMessage(prompt);
        console.log(`[Gemini API] Successfully received response from Google.`);
        return result.response;
    } catch (error) {
        console.error("Error calling Gemini API:", error);
        throw new Error("I hit an error while thinking about that. Please try again.");
    }
}

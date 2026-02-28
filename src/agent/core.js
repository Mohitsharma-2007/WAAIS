import { generateResponse } from '../services/openrouter.js';
import { toolDeclarations, executeTool } from '../tools/registry.js';
import { getHistory, saveMessage } from '../db/connection.js';
import emitter from '../utils/emitter.js';
import { getFilteredTools, getSystemPrompt } from './access.js';

// The context limit
const MAX_HISTORY_LENGTH = 20;

export const AgentCore = {
    /**
     * Process an incoming message, maintain history, and get the AI's response.
     * Implements a ReAct loop for tool execution.
     * @param {string} userId The user's specific id (e.g. whatsapp number)
     * @param {string} message Text from the user
     * @param {"OWNER" | "FAMILY" | "PUBLIC"} tier The access tier of the caller
     * @returns {Promise<string>} Text reply to send back
     */
    async processMessage(userId, message, tier = 'PUBLIC') {
        try {
            // Get tier-specific system prompt and tools
            const systemPrompt = getSystemPrompt(tier);
            const availableTools = getFilteredTools(tier);

            // Fetch conversation history from SQLite
            const conversationHistory = await getHistory(userId, MAX_HISTORY_LENGTH);

            let isFirstCall = true;
            let currentMessage = message;
            let finalResponseText = "Sorry, I couldn't formulate a response.";

            while (true) {
                // Get response with tier-aware prompt and tools
                const response = await generateResponse(systemPrompt, conversationHistory, currentMessage, availableTools);

                // Add the user message / tool responses to our own history manually now that the call succeeded
                if (isFirstCall) {
                    conversationHistory.push({ role: 'user', parts: [{ text: currentMessage }] });
                    isFirstCall = false;
                } else {
                    // For tool responses, currentMessage is a structured object
                    conversationHistory.push({ role: 'user', parts: currentMessage });
                }

                const functionCalls = response.functionCalls();

                if (functionCalls && functionCalls.length > 0) {
                    // It wants to call tools. Add the model's function call request to history.
                    conversationHistory.push({ role: 'model', parts: response.candidates[0].content.parts });

                    const toolResponses = [];
                    for (const call of functionCalls) {
                        emitter.emit('agent_thought', { text: `[Executing Tool: ${call.name}]` });
                        emitter.emit('tool_execution', { tool: call.name, args: call.args });
                        console.log(`[${tier}] Executing tool: ${call.name} with args`, call.args);
                        const result = await executeTool(userId, call.name, call.args);
                        toolResponses.push({
                            functionResponse: {
                                name: call.name,
                                response: result
                            }
                        });
                    }

                    // Loop again, passing the tool responses as the "prompt" for the next turn
                    currentMessage = toolResponses;
                } else {
                    // Plain text response
                    finalResponseText = response.text();
                    emitter.emit('agent_thought', { text: finalResponseText });
                    conversationHistory.push({ role: 'model', parts: [{ text: finalResponseText }] });

                    // Save to SQLite now that it succeeded
                    await saveMessage(userId, 'user', JSON.stringify([{ text: message }]));
                    await saveMessage(userId, 'model', JSON.stringify([{ text: finalResponseText }]));

                    break;
                }
            }

            return finalResponseText;
        } catch (error) {
            console.error("AgentCore Error:", error);
            // Graceful fallback for the user
            return "Oops, I ran into an unexpected technical issue processing that. Please try again.";
        }
    }
};

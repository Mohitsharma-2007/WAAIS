import OpenAI from "openai";
import env from '../config/env.js';

const openai = new OpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: env.OPENROUTER_API_KEY,
});

const FALLBACK_MODELS = [
    "stepfun/step-3.5-flash:free",
    "arcee-ai/trinity-large-preview:free",
    "upstage/solar-pro-3:free",
    "liquid/lfm-2.5-1.2b-thinking:free",
    "liquid/lfm-2.5-1.2b-instruct:free",
    "nvidia/nemotron-3-nano-30b-a3b:free",
    "arcee-ai/trinity-mini:free",
    "nvidia/nemotron-nano-12b-v2-vl:free",
    "qwen/qwen3-next-80b-a3b-instruct:free",
    "nvidia/nemotron-nano-9b-v2:free",
    "openai/gpt-oss-120b:free",
    "openai/gpt-oss-20b:free",
    "z-ai/glm-4.5-air:free",
    "qwen/qwen3-coder:free",
    "cognitivecomputations/dolphin-mistral-24b-venice-edition:free",
    "google/gemma-3n-e2b-it:free",
    "deepseek/deepseek-r1-0528:free",
    "google/gemma-3n-e4b-it:free",
    "qwen/qwen3-4b:free",
    "mistralai/mistral-small-3.1-24b-instruct:free",
    "google/gemma-3-4b-it:free",
    "google/gemma-3-12b-it:free",
    "google/gemma-3-27b-it:free",
    "meta-llama/llama-3.3-70b-instruct:free",
    "meta-llama/llama-3.2-3b-instruct:free",
    "nousresearch/hermes-3-llama-3.1-405b:free"
];

let currentModelIndex = 0;

/**
 * Generate a response using OpenRouter (OpenAI SDK format).
 * Translates Gemini's systemInstruction, history, and tools to OpenAI format.
 * @param {string} systemInstruction The system prompt (persona)
 * @param {Array} history Array of Gemini-format messages { role: "user" | "model", parts: [{text: "..."}] }
 * @param {string} prompt The new user message (string or functionResponse array)
 * @param {Array} tools Array of Gemini-format tool declarations
 * @returns {Promise<any>} An object mirroring the Gemini response API (`text()`, `functionCalls()`, `candidates`)
 */
export async function generateResponse(systemInstruction, history, prompt, tools = []) {
    try {
        // 1. Convert System Instruction
        const messages = [
            { role: "system", content: systemInstruction }
        ];

        // 2. Convert History
        // Gemini: { role: "user" | "model", parts: [{text: "foo"}, {functionCall: ...}, {functionResponse: ...}]}
        // OpenAI: { role: "user" | "assistant" | "tool", content: "...", tool_calls: [...], tool_call_id: "..." }
        for (const msg of history) {
            let role = msg.role === 'model' ? 'assistant' : 'user';

            // Reconstruct parts
            for (const part of msg.parts) {
                if (part.text) {
                    messages.push({ role, content: part.text });
                } else if (part.functionCall) {
                    messages.push({
                        role: "assistant",
                        content: null,
                        tool_calls: [{
                            id: `call_${part.functionCall.name}`,
                            type: "function",
                            function: {
                                name: part.functionCall.name,
                                arguments: JSON.stringify(part.functionCall.args)
                            }
                        }]
                    });
                } else if (part.functionResponse) {
                    messages.push({
                        role: "tool",
                        tool_call_id: `call_${part.functionResponse.name}`,
                        content: JSON.stringify(part.functionResponse.response)
                    });
                }
            }
        }

        // 3. Add current prompt
        if (typeof prompt === 'string') {
            messages.push({ role: "user", content: prompt });
        } else if (Array.isArray(prompt)) {
            // Handle tool responses passed as current message
            for (const p of prompt) {
                if (p.functionResponse) {
                    messages.push({
                        role: "tool",
                        tool_call_id: `call_${p.functionResponse.name}`,
                        content: JSON.stringify(p.functionResponse.response)
                    });
                }
            }
        }

        let openAITools = undefined;
        if (tools && tools.length > 0) {
            openAITools = tools.map(t => ({
                type: "function",
                function: {
                    name: t.name,
                    description: t.description,
                    parameters: t.parameters
                }
            }));
        }

        let attempts = 0;
        const maxAttempts = FALLBACK_MODELS.length;

        while (attempts < maxAttempts) {
            const currentModel = FALLBACK_MODELS[currentModelIndex];
            console.log(`[OpenRouter] Requesting model ${currentModel} with ${messages.length} messages (Attempt ${attempts + 1}/${maxAttempts}).`);

            try {
                const response = await openai.chat.completions.create({
                    model: currentModel,
                    messages: messages,
                    tools: openAITools,
                    // OpenRouter features
                    extra_headers: {
                        "HTTP-Referer": env.GOOGLE_REDIRECT_URI, // Required for OpenRouter ranking
                        "X-Title": "Project Narayan"
                    }
                });

                const choice = response.choices[0];
                const message = choice.message;

                // Wrap response to match the shape AgentCore expects from Gemini
                return {
                    text: () => message.content || "",
                    functionCalls: () => {
                        if (message.tool_calls && message.tool_calls.length > 0) {
                            return message.tool_calls.map(tc => {
                                let args = {};
                                try {
                                    args = JSON.parse(tc.function.arguments);
                                } catch (e) { }
                                return {
                                    name: tc.function.name,
                                    args: args
                                };
                            });
                        }
                        return undefined;
                    },
                    candidates: [{
                        content: {
                            parts: message.tool_calls ?
                                message.tool_calls.map(tc => ({
                                    functionCall: {
                                        name: tc.function.name,
                                        args: JSON.parse(tc.function.arguments || "{}")
                                    }
                                })) :
                                [{ text: message.content }]
                        }
                    }]
                };

            } catch (error) {
                // Check if error is related to rate limits (429) or quota/payment (402)
                const isLimitError = error.status === 429 || error.status === 402 || (error.message && (error.message.includes('429') || error.message.includes('402') || error.message.includes('free-models-per-day') || error.message.includes('rate limit')));

                if (isLimitError) {
                    console.warn(`[OpenRouter] Model ${currentModel} failed due to limit error: ${error.message}. Switching to next model...`);
                    currentModelIndex = (currentModelIndex + 1) % FALLBACK_MODELS.length;
                    attempts++;
                } else {
                    // It's a different kind of error (e.g. invalid request format), throw it immediately
                    throw error;
                }
            }
        }

        // If we exit the loop, all models failed
        throw new Error("All configured OpenRouter fallback models failed due to rate limits or quotas.");

    } catch (error) {
        console.error("Error calling OpenRouter API:", error);
        throw new Error(`AI Provider Error: ${error.message}`);
    }
}

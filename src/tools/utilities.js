import axios from 'axios';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { isPathAllowed } from '../config/env.js';

export const utilityDeclarations = [
    {
        name: "get_current_time",
        description: "Get the current local date and time. Use this when you need accurate temporal context (e.g. 'what time is it', 'is it Tuesday').",
        parameters: {
            type: "object",
            properties: {},
            required: []
        }
    },
    {
        name: "get_crypto_price",
        description: "Get the real-time price of a cryptocurrency from Binance.",
        parameters: {
            type: "object",
            properties: {
                symbol: {
                    type: "string",
                    description: "The cryptocurrency trading pair symbol (e.g., BTCUSDT, ETHUSDT, SOLUSDT)."
                }
            },
            required: ["symbol"]
        }
    },
    {
        name: "generate_image",
        description: "Generate a synthetic image based on a text prompt and save it automatically to the user's local disk.",
        parameters: {
            type: "object",
            properties: {
                prompt: {
                    type: "string",
                    description: "A highly descriptive text prompt detailing the image to generate."
                }
            },
            required: ["prompt"]
        }
    }
];

export async function getCurrentTime() {
    return {
        iso: new Date().toISOString(),
        local: new Date().toLocaleString()
    };
}

export async function getCryptoPrice(symbol) {
    try {
        const url = `https://api.binance.com/api/v3/ticker/price?symbol=${symbol.toUpperCase()}`;
        const response = await axios.get(url);
        return {
            symbol: response.data.symbol,
            price: parseFloat(response.data.price)
        };
    } catch (error) {
        if (error.response && error.response.status === 400) {
            throw new Error(`Invalid or unsupported trading pair symbol: ${symbol}. Make sure to use the correct format (e.g. BTCUSDT).`);
        }
        throw new Error(`Failed to fetch crypto price: ${error.message}`);
    }
}

export async function generateImage(prompt) {
    try {
        // Encode the prompt for the URL
        const encodedPrompt = encodeURIComponent(prompt);
        // Using pollinations.ai - a free, keyless image generation endpoint
        const imageUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=1024&height=1024&nologo=true`;

        // Download the image
        const response = await axios.get(imageUrl, { responseType: 'arraybuffer' });

        // Ensure Downloads directory exists
        const downloadsDir = path.resolve(process.cwd(), 'Downloads');
        await fs.mkdir(downloadsDir, { recursive: true });

        // Generate a random filename
        const filename = `generation_${crypto.randomBytes(4).toString('hex')}.jpg`;
        const filePath = path.join(downloadsDir, filename);

        // Security check
        if (!isPathAllowed(filePath)) {
            throw new Error(`Access denied: Target path ${filePath} is blocked.`);
        }

        // Save binary file
        await fs.writeFile(filePath, response.data);

        return {
            status: "success",
            message: `Image successfully generated and saved.`,
            prompt_used: prompt,
            absolute_path: filePath
        };

    } catch (error) {
        throw new Error(`Failed to generate or save image: ${error.message}`);
    }
}

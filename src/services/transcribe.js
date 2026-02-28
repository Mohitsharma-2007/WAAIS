import axios from 'axios';
import FormData from 'form-data';
import fs from 'fs';

/**
 * Transcribe an audio file (OGG/Opus from WhatsApp) to text using Groq's Whisper API.
 * Supports all languages automatically (multilingual).
 * 
 * @param {string} filePath - Absolute path to the audio file on disk.
 * @returns {Promise<string>} The transcribed text.
 */
export async function transcribeAudio(filePath) {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey || apiKey === 'YOUR_GROQ_API_KEY_HERE') {
        throw new Error('GROQ_API_KEY is not configured in .env');
    }

    const form = new FormData();
    form.append('file', fs.createReadStream(filePath));
    form.append('model', 'whisper-large-v3-turbo');
    // No 'language' param means auto-detect (multilingual)

    try {
        const response = await axios.post(
            'https://api.groq.com/openai/v1/audio/transcriptions',
            form,
            {
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    ...form.getHeaders()
                },
                maxContentLength: Infinity,
                maxBodyLength: Infinity,
                timeout: 30000 // 30 second timeout
            }
        );

        const transcript = response.data.text;
        console.log(`[Transcription] Success: "${transcript.substring(0, 80)}..."`);
        return transcript;
    } catch (error) {
        const errMsg = error.response?.data?.error?.message || error.message;
        console.error(`[Transcription] Failed: ${errMsg}`);
        throw new Error(`Voice transcription failed: ${errMsg}`);
    }
}

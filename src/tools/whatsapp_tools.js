import emitter from '../utils/emitter.js';

export const whatsappDeclarations = [
    {
        name: "send_whatsapp_message",
        description: "Send a WhatsApp text message to a specific phone number. You can use this when the Owner asks you to message someone (e.g. 'Tell my Mom I am coming home'). Use the correct country code without a plus sign (e.g. 919711378315).",
        parameters: {
            type: "object",
            properties: {
                phone_number: {
                    type: "string",
                    description: "The destination phone number including country code, but NO plus sign (e.g. 919911257866)."
                },
                message: {
                    type: "string",
                    description: "The exact message you want to send."
                }
            },
            required: ["phone_number", "message"]
        }
    }
];

export async function sendWhatsappMessage(phoneNumber, message) {
    return new Promise((resolve) => {
        // We emit an event because the WhatsApp client instance lives inside whatsapp.js
        emitter.emit('send_whatsapp_text', {
            number: phoneNumber,
            text: message,
            callback: (success, errorMsg) => {
                if (success) {
                    resolve(`Successfully sent message to ${phoneNumber}`);
                } else {
                    resolve(`Failed to send message to ${phoneNumber}: ${errorMsg}`);
                }
            }
        });
    });
}

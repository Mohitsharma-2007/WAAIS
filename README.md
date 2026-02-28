# WAAIS - WhatsApp Autonomous AI System

WAAIS is a fully autonomous, voice-capable personal AI assistant that lives right on your WhatsApp.
It has the ability to browse the web, read and write files on your host machine, schedule tasks, send proactively out to others, and transcribe voice messages automatically.

It features a 3-tier security architecture:
1. **OWNER**: Full host system control, file system read/write, cybersecurity suite, and memory access.
2. **FAMILY**: Read-only tools (Weather, News, Wikipedia, Translation).
3. **PUBLIC**: Chat-only access. Unknown messages are summarized and automatically forwarded to the Owner.

## Prerequisites
- Node.js installed (v18+ recommended)
- A connected WhatsApp account
- [OpenRouter](https://openrouter.ai) free API key
- [Groq](https://console.groq.com) free API key (for voice transcription)

## Quick Start Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
1. Rename `.env.example` to `.env`
2. Fill in the required API keys:
   - `OPENROUTER_API_KEY`: Get this from OpenRouter
   - `GROQ_API_KEY`: Get this from Groq Console (for voice to text)
3. Set your phone numbers (including country code, but NO plus sign `+`):
   - `OWNER_NUMBER`: Your personal phone number (e.g. 919999999999)
   - `FAMILY_NUMBERS`: Comma-separated list of trusted family members

### 3. Customize the AI
Open `src/agent/access.js` and edit the placeholders:
Replace `[Owner Name]` with your actual name so the AI knows who it belongs to.

### 4. Start the Server
```bash
npm start
```

### 5. Link WhatsApp
On first boot, the terminal will display a QR code.
Open WhatsApp on your phone → Linked Devices → Link a Device.
Scan the terminal QR code.

The system will say **"WhatsApp Client is ready - Narayan is online ✅"**

## Features & Usage

Send a message from your Owner phone number to the WhatsApp account hosting the bot.
- Say: *"What's the weather like in Tokyo?"*
- Say: *"Transcribe this voice note."* (Just send a voice message directly)
- Say: *"Create a PDF summary of the latest AI news and send it to Mom."*
- Say: *"Search my C:\ drive for any files named budget.xlsx"* (Owner only!)
- Say: *"Take a screenshot of my computer and send it to me"* (Owner only!)

Enjoy your personal, fully autonomous AI OS!

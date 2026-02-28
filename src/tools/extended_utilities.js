import axios from 'axios';
import os from 'os';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { isPathAllowed } from '../config/env.js';
import { exec } from 'child_process';
import util from 'util';

const execAsync = util.promisify(exec);

export const extendedUtilityDeclarations = [
    // Computation & OS Utilities
    {
        name: "calculate_expression",
        description: "Safely evaluates a mathematical expression (e.g. '25 * (100 / 3.4)').",
        parameters: { type: "object", properties: { expression: { type: "string" } }, required: ["expression"] }
    },
    {
        name: "get_system_info",
        description: "Returns deeply advanced real PC stats, including WiFi, Bluetooth, Battery levels, and Top CPU processes running right now.",
        parameters: { type: "object", properties: {}, required: [] }
    },
    {
        name: "open_on_host",
        description: "Physically opens a URL, application, or file on the local host monitor using Windows standard protocols.",
        parameters: { type: "object", properties: { target: { type: "string" } }, required: ["target"] }
    },
    {
        name: "run_host_command",
        description: "Executes a raw Windows Command Line / PowerShell command on the host machine. USE WITH CAUTION to control the physical machine.",
        parameters: { type: "object", properties: { command: { type: "string" } }, required: ["command"] }
    },
    {
        name: "take_screenshot",
        description: "Takes a physical, high-res screenshot of all virtual monitors and saves it locally.",
        parameters: { type: "object", properties: {}, required: [] }
    },
    {
        name: "speak_text",
        description: "Executes a Text-to-Speech (TTS) command to physically speak a message out loud on the host machine speakers.",
        parameters: { type: "object", properties: { text: { type: "string" }, rate: { type: "number", description: "Speed of speech from -10 to 10 (default 0)" }, volume: { type: "number", description: "Volume from 0 to 100 (default 100)" } }, required: ["text"] }
    },
    {
        name: "press_key_combination",
        description: "Uses SendKeys emulation to physically press keys on the host machine. Examples: '{ENTER}', '{TAB}', '^c' (Ctrl+C), 'Hello World'. Useful after opening a browser to type or navigate.",
        parameters: { type: "object", properties: { keys: { type: "string" }, delay_ms: { type: "number", description: "Delay before pressing keys in milliseconds" } }, required: ["keys"] }
    },
    {
        name: "set_system_volume",
        description: "Adjusts or toggles the host machine volume using media keys. Actions: 'up', 'down', 'mute'.",
        parameters: { type: "object", properties: { action: { type: "string", enum: ["up", "down", "mute"] } }, required: ["action"] }
    },
    {
        name: "kill_process",
        description: "Gracefully or forcefully terminates a misbehaving process by Name or PID.",
        parameters: { type: "object", properties: { process_name: { type: "string" }, pid: { type: "number" }, force: { type: "boolean" } }, required: [] }
    },
    {
        name: "focus_window",
        description: "Finds an application window by its title (wildcards allowed, e.g. '*Notepad*') and brings it to the absolute foreground.",
        parameters: { type: "object", properties: { window_title: { type: "string" } }, required: ["window_title"] }
    },
    {
        name: "get_clipboard_text",
        description: "Reads the text currently copied to the Windows clipboard.",
        parameters: { type: "object", properties: {}, required: [] }
    },
    {
        name: "set_clipboard_text",
        description: "Physically copies text into the Windows clipboard.",
        parameters: { type: "object", properties: { text: { type: "string" } }, required: ["text"] }
    },
    {
        name: "lock_workstation",
        description: "Instantly secures the PC by triggering the Windows Lock Screen.",
        parameters: { type: "object", properties: {}, required: [] }
    },
    {
        name: "empty_trash",
        description: "Empties the Windows Recycle Bin permanently.",
        parameters: { type: "object", properties: {}, required: [] }
    },
    {
        name: "minimize_all_windows",
        description: "Minimizes all open windows on the host desktop (Win+D).",
        parameters: { type: "object", properties: {}, required: [] }
    },
    {
        name: "set_screen_brightness",
        description: "Sets the host screen brightness percentage (0-100). Note: Only works on supported monitors (laptops/built-in display).",
        parameters: { type: "object", properties: { level: { type: "number", description: "Brightness level 0-100" } }, required: ["level"] }
    },
    {
        name: "generate_password",
        description: "Generates a secure, random password of a specified length.",
        parameters: { type: "object", properties: { length: { type: "number", description: "Length of the password (default 16)" } }, required: [] }
    },
    {
        name: "generate_uuid",
        description: "Returns a secure, random UUID v4 string.",
        parameters: { type: "object", properties: {}, required: [] }
    },
    {
        name: "hash_text",
        description: "Generates a SHA-256 hash for a given text string.",
        parameters: { type: "object", properties: { text: { type: "string" } }, required: ["text"] }
    },
    {
        name: "encode_base64",
        description: "Encodes a given text string into Base64 format.",
        parameters: { type: "object", properties: { text: { type: "string" } }, required: ["text"] }
    },
    {
        name: "decode_base64",
        description: "Decodes a Base64 string back to human-readable text.",
        parameters: { type: "object", properties: { base64: { type: "string" } }, required: ["base64"] }
    },

    // Finance & Network
    {
        name: "convert_currency",
        description: "Converts between fiat currencies (e.g. 'USD', 'INR', 'EUR') using a free exchange rate API.",
        parameters: { type: "object", properties: { from_currency: { type: "string" }, to_currency: { type: "string" }, amount: { type: "number" } }, required: ["from_currency", "to_currency", "amount"] }
    },
    {
        name: "get_ip_info",
        description: "Looks up geographical and ISP information for an IP address or domain name.",
        parameters: { type: "object", properties: { ip_or_domain: { type: "string", description: "If left blank, gets the server's own IP info." } }, required: [] }
    },
    {
        name: "get_website_status",
        description: "Pings a URL to check if a website is online or down.",
        parameters: { type: "object", properties: { url: { type: "string", description: "e.g. https://google.com" } }, required: ["url"] }
    },

    // Information & Search
    {
        name: "get_dictionary_definition",
        description: "Look up definitions, synonyms, and phonetics for an English word.",
        parameters: { type: "object", properties: { word: { type: "string" } }, required: ["word"] }
    },
    {
        name: "get_github_user",
        description: "Fetches public profile stats (repos, followers) for a GitHub username.",
        parameters: { type: "object", properties: { username: { type: "string" } }, required: ["username"] }
    },
    {
        name: "get_hacker_news_top",
        description: "Fetches the current top 5 trending tech stories on Hacker News.",
        parameters: { type: "object", properties: {}, required: [] }
    },
    {
        name: "get_space_station_location",
        description: "Gets the real-time latitude/longitude coordinates of the ISS.",
        parameters: { type: "object", properties: {}, required: [] }
    },

    // Fun & Demographics
    {
        name: "guess_age_by_name",
        description: "Estimates a person's age based on their first name globally.",
        parameters: { type: "object", properties: { name: { type: "string" } }, required: ["name"] }
    },
    {
        name: "guess_gender_by_name",
        description: "Estimates a person's gender based on their first name.",
        parameters: { type: "object", properties: { name: { type: "string" } }, required: ["name"] }
    },
    {
        name: "guess_nationality_by_name",
        description: "Predicts the most likely countries of origin for a name.",
        parameters: { type: "object", properties: { name: { type: "string" } }, required: ["name"] }
    },
    {
        name: "get_joke",
        description: "Fetches a random general punchline joke.",
        parameters: { type: "object", properties: {}, required: [] }
    },
    {
        name: "get_programming_joke",
        description: "Fetches a random software engineering / programming joke.",
        parameters: { type: "object", properties: {}, required: [] }
    },
    {
        name: "get_random_fact",
        description: "Fetches a verified, random piece of trivia.",
        parameters: { type: "object", properties: {}, required: [] }
    },
    {
        name: "get_random_quote",
        description: "Returns an inspirational or historical quote.",
        parameters: { type: "object", properties: {}, required: [] }
    },
    {
        name: "get_cat_fact",
        description: "Fetches a random fact specifically about cats.",
        parameters: { type: "object", properties: {}, required: [] }
    },

    // Media
    {
        name: "generate_qr_code",
        description: "Generates a QR code image for any text or URL and saves it to local disk.",
        parameters: { type: "object", properties: { data: { type: "string", description: "The text or URL to encode." } }, required: ["data"] }
    },
    {
        name: "get_random_dog_image",
        description: "Fetches a random image of a dog and saves it to local disk.",
        parameters: { type: "object", properties: {}, required: [] }
    }
];


// --- IMPLEMENTATIONS ---

// Computation & OS
export async function calculateExpression(expression) {
    try {
        // Safe limited eval using Function constructor, stripped of alphabetic characters except basic math
        const sanitized = expression.replace(/[^0-9+\-*/(). ]/g, '');
        const result = new Function(`return ${sanitized}`)();
        return { expression: sanitized, result };
    } catch (e) {
        throw new Error("Invalid mathematical expression.");
    }
}

export async function getSystemInfo() {
    let battery = "Unknown";
    let wifi = "Unknown";
    let tasks = "Unknown / Access Denied";
    let bluetooth = "Unknown";

    if (process.platform === 'win32') {
        try {
            const { stdout: batOut } = await execAsync("powershell -Command \"Get-WmiObject -Class Win32_Battery | Select-Object -Property EstimatedChargeRemaining, BatteryStatus\"");
            battery = batOut.trim();
        } catch (e) { }

        try {
            const { stdout: wifiOut } = await execAsync("powershell -Command \"netsh wlan show interfaces\"");
            wifi = wifiOut.trim();
        } catch (e) { }

        try {
            const { stdout: blOut } = await execAsync("powershell -Command \"Get-PnpDevice -Class Bluetooth | Where-Object Status -eq 'OK' | Select-Object -Property FriendlyName\"");
            bluetooth = blOut.trim();
        } catch (e) { }

        try {
            const { stdout: tasksOut } = await execAsync("powershell -Command \"Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 ProcessName, CPU, Id\"");
            tasks = tasksOut.trim();
        } catch (e) { }
    }

    return {
        platform: os.platform(),
        architecture: os.arch(),
        cpu_model: os.cpus()[0].model,
        total_memory_gb: (os.totalmem() / 1e9).toFixed(2),
        free_memory_gb: (os.freemem() / 1e9).toFixed(2),
        uptime_hours: (os.uptime() / 3600).toFixed(2),
        battery_status: battery || "Plugged In / No Battery",
        wifi_interfaces: wifi || "Not Connected",
        active_bluetooth_devices: bluetooth || "None",
        top_processes: tasks || "Unable to fetch"
    };
}

export async function openOnHost(target) {
    if (process.platform !== 'win32') {
        throw new Error("open_on_host is only supported on Windows.");
    }
    try {
        await execAsync(`powershell -Command "Start-Process '${target.replace(/'/g, "''")}' -WindowStyle Maximized"`);
        return { success: true, message: `Successfully requested host to open: ${target}` };
    } catch (e) {
        throw new Error(`Failed to open on host: ${e.message}`);
    }
}

export async function runHostCommand(command) {
    try {
        const { stdout, stderr } = await execAsync(command);
        return { stdout: stdout.trim(), stderr: stderr.trim() };
    } catch (e) {
        return { error: e.message, stdout: e.stdout, stderr: e.stderr };
    }
}

export async function generatePassword(length = 16) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+~`|}{[]:;?><,./-=';
    let password = '';
    for (let i = 0; i < length; i++) {
        password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return { password };
}

export async function generateUuid() {
    return { uuid: crypto.randomUUID() };
}

export async function hashText(text) {
    return { hash: crypto.createHash('sha256').update(text).digest('hex'), algorithm: 'sha256' };
}

export async function encodeBase64(text) {
    return { base64: Buffer.from(text).toString('base64') };
}

export async function decodeBase64(base64) {
    return { text: Buffer.from(base64, 'base64').toString('ascii') };
}

// Finance & Network
export async function convertCurrency(from, to, amount) {
    from = from.toUpperCase();
    to = to.toUpperCase();
    try {
        const response = await axios.get(`https://open.er-api.com/v6/latest/${from}`);
        if (response.data.result === 'success') {
            const rate = response.data.rates[to];
            if (!rate) throw new Error(`Currency ${to} not found.`);
            return { from, to, amount, rate, converted_amount: amount * rate, updated_at: response.data.time_last_update_utc };
        }
        throw new Error("API Failure");
    } catch (e) {
        throw new Error(`Currency conversion failed: ${e.message}`);
    }
}

export async function getIpInfo(ipOrDomain = '') {
    try {
        const response = await axios.get(`http://ip-api.com/json/${ipOrDomain}`);
        return response.data;
    } catch (e) {
        throw new Error(`IP Lookup failed: ${e.message}`);
    }
}

export async function getWebsiteStatus(url) {
    try {
        if (!url.startsWith('http')) url = 'https://' + url;
        const start = Date.now();
        const response = await axios.get(url, { timeout: 5000 });
        const time = Date.now() - start;
        return { url, status: response.status, statusText: response.statusText, ping_ms: time, online: true };
    } catch (e) {
        return { url, error: e.message, online: false };
    }
}

// Information & Search
export async function getDictionaryDefinition(word) {
    try {
        const response = await axios.get(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
        return response.data[0];
    } catch (e) {
        throw new Error(`Word '${word}' not found in dictionary.`);
    }
}

export async function getGithubUser(username) {
    try {
        const response = await axios.get(`https://api.github.com/users/${encodeURIComponent(username)}`);
        return {
            name: response.data.name,
            login: response.data.login,
            bio: response.data.bio,
            public_repos: response.data.public_repos,
            followers: response.data.followers,
            following: response.data.following,
            created_at: response.data.created_at,
            html_url: response.data.html_url
        };
    } catch (e) {
        throw new Error(`GitHub user '${username}' not found.`);
    }
}

export async function getHackerNewsTop() {
    try {
        const topIds = await axios.get('https://hacker-news.firebaseio.com/v0/topstories.json');
        const ids = topIds.data.slice(0, 5);
        const stories = [];
        for (const id of ids) {
            const item = await axios.get(`https://hacker-news.firebaseio.com/v0/item/${id}.json`);
            stories.push({ title: item.data.title, url: item.data.url, score: item.data.score });
        }
        return stories;
    } catch (e) {
        throw new Error(`Failed to fetch Hacker News: ${e.message}`);
    }
}

export async function getSpaceStationLocation() {
    try {
        const response = await axios.get('https://api.wheretheiss.at/v1/satellites/25544');
        return { latitude: response.data.latitude, longitude: response.data.longitude, velocity: response.data.velocity, altitude: response.data.altitude };
    } catch (e) {
        throw new Error(`ISS lookup failed: ${e.message}`);
    }
}

// Fun & Demographics
export async function guessAgeByName(name) {
    try {
        const response = await axios.get(`https://api.agify.io/?name=${encodeURIComponent(name)}`);
        return response.data;
    } catch (e) { return { error: e.message }; }
}

export async function guessGenderByName(name) {
    try {
        const response = await axios.get(`https://api.genderize.io/?name=${encodeURIComponent(name)}`);
        return response.data;
    } catch (e) { return { error: e.message }; }
}

export async function guessNationalityByName(name) {
    try {
        const response = await axios.get(`https://api.nationalize.io/?name=${encodeURIComponent(name)}`);
        return response.data;
    } catch (e) { return { error: e.message }; }
}

export async function getJoke() {
    try {
        const response = await axios.get('https://official-joke-api.appspot.com/random_joke');
        return `${response.data.setup}\n\n${response.data.punchline}`;
    } catch (e) { return { error: e.message }; }
}

export async function getProgrammingJoke() {
    try {
        const response = await axios.get('https://v2.jokeapi.dev/joke/Programming?blacklistFlags=nsfw,religious,political,racist,sexist,explicit&type=single');
        if (response.data.joke) return response.data.joke;
        return "I tried to get a programming joke, but I got a 404 instead.";
    } catch (e) { return { error: e.message }; }
}

export async function getRandomFact() {
    try {
        const response = await axios.get('https://uselessfacts.jsph.pl/api/v2/facts/random');
        return response.data.text;
    } catch (e) { return { error: e.message }; }
}

export async function getRandomQuote() {
    try {
        const response = await axios.get('https://zenquotes.io/api/random');
        return `${response.data[0].q}\n— ${response.data[0].a}`;
    } catch (e) { return { error: e.message }; }
}

export async function getCatFact() {
    try {
        const response = await axios.get('https://catfact.ninja/fact');
        return response.data.fact;
    } catch (e) { return { error: e.message }; }
}

// Media
export async function generateQrCode(data) {
    try {
        const encoded = encodeURIComponent(data);
        const url = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encoded}`;

        const response = await axios.get(url, { responseType: 'arraybuffer' });
        const downloadsDir = path.resolve(process.cwd(), 'Downloads');
        await fs.mkdir(downloadsDir, { recursive: true });

        const filename = `qrcode_${crypto.randomBytes(4).toString('hex')}.png`;
        const filePath = path.join(downloadsDir, filename);

        if (!isPathAllowed(filePath)) throw new Error(`Access denied: Target path ${filePath} is blocked.`);

        await fs.writeFile(filePath, response.data);
        return { status: "success", data_encoded: data, absolute_path: filePath };
    } catch (e) {
        throw new Error(`Failed to generate QR Code: ${e.message}`);
    }
}

export async function getRandomDogImage() {
    try {
        const msgResponse = await axios.get('https://dog.ceo/api/breeds/image/random');
        const imageUrl = msgResponse.data.message;

        const response = await axios.get(imageUrl, { responseType: 'arraybuffer' });
        const downloadsDir = path.resolve(process.cwd(), 'Downloads');
        await fs.mkdir(downloadsDir, { recursive: true });

        const filename = `dog_${crypto.randomBytes(4).toString('hex')}.jpg`;
        const filePath = path.join(downloadsDir, filename);

        if (!isPathAllowed(filePath)) throw new Error(`Access denied: Target path ${filePath} is blocked.`);

        await fs.writeFile(filePath, response.data);
        return { status: "success", absolute_path: filePath };
    } catch (e) {
        throw new Error(`Failed to download dog image: ${e.message}`);
    }
}

// Physical Host Controllers
export async function takeScreenshot() {
    if (process.platform !== 'win32') throw new Error("take_screenshot only supported on Windows.");
    try {
        const downloadsDir = path.resolve(process.cwd(), 'Downloads');
        await fs.mkdir(downloadsDir, { recursive: true });
        const filePath = path.join(downloadsDir, `screenshot_${crypto.randomBytes(4).toString('hex')}.jpg`);

        const psScript = `
        Add-Type -AssemblyName System.Windows.Forms
        Add-Type -AssemblyName System.Drawing
        $minX = 0; $minY = 0; $maxX = 0; $maxY = 0;
        foreach ($screen in [System.Windows.Forms.Screen]::AllScreens) {
            if ($screen.Bounds.X -lt $minX) { $minX = $screen.Bounds.X }
            if ($screen.Bounds.Y -lt $minY) { $minY = $screen.Bounds.Y }
            if ($screen.Bounds.X + $screen.Bounds.Width -gt $maxX) { $maxX = ($screen.Bounds.X + $screen.Bounds.Width) }
            if ($screen.Bounds.Y + $screen.Bounds.Height -gt $maxY) { $maxY = ($screen.Bounds.Y + $screen.Bounds.Height) }
        }
        $width = $maxX - $minX
        $height = $maxY - $minY
        $bmp = New-Object System.Drawing.Bitmap $width, $height
        $graphics = [System.Drawing.Graphics]::FromImage($bmp)
        $graphics.CopyFromScreen($minX, $minY, 0, 0, $bmp.Size)
        $bmp.Save('${filePath.replace(/\\/g, '\\\\')}', [System.Drawing.Imaging.ImageFormat]::Jpeg)
        $graphics.Dispose()
        $bmp.Dispose()
        `;
        await execAsync(`powershell -Command "${psScript.replace(/\n/g, '; ')}"`);
        return { status: "success", absolute_path: filePath };
    } catch (e) { throw new Error(`Screenshot failed: ${e.message}`); }
}

export async function speakText(text, rate = 0, volume = 100) {
    if (process.platform !== 'win32') throw new Error("speak_text only supported on Windows.");
    try {
        const safeText = text.replace(/'/g, "''").replace(/"/g, '""');
        const psScript = `
        Add-Type -AssemblyName System.Speech;
        $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer;
        $synth.Rate = ${rate};
        $synth.Volume = ${volume};
        $synth.Speak('${safeText}');
        `;
        exec(`powershell -Command "${psScript}"`);
        return { status: "success", message: "Speech synthesizer triggered." };
    } catch (e) { throw new Error(`TTS failed: ${e.message}`); }
}

export async function pressKeyCombination(keys, delay_ms = 0) {
    if (process.platform !== 'win32') throw new Error("press_key_combination only supported on Windows.");
    try {
        const safeKeys = keys.replace(/'/g, "''");
        const psScript = `
        Add-Type -AssemblyName System.Windows.Forms;
        if (${delay_ms} -gt 0) { Start-Sleep -Milliseconds ${delay_ms}; }
        [System.Windows.Forms.SendKeys]::SendWait('${safeKeys}');
        `;
        await execAsync(`powershell -Command "${psScript}"`);
        return { status: "success", keys_sent: keys, delayed_ms: delay_ms };
    } catch (e) { throw new Error(`Failed to send keys: ${e.message}`); }
}

export async function setSystemVolume(action) {
    if (process.platform !== 'win32') throw new Error("set_system_volume only supported on Windows.");
    try {
        let keycode = '';
        if (action === 'mute') keycode = '[char]173';
        else if (action === 'down') keycode = '[char]174';
        else if (action === 'up') keycode = '[char]175';
        else throw new Error("Invalid volume action");

        const psScript = `
        Add-Type -AssemblyName System.Windows.Forms;
        [System.Windows.Forms.SendKeys]::SendWait(${keycode});
        `;
        await execAsync(`powershell -Command "${psScript}"`);
        return { status: "success", action_taken: action };
    } catch (e) { throw new Error(`Volume adjust failed: ${e.message}`); }
}

export async function killProcess(process_name, pid, force = false) {
    if (process.platform !== 'win32') throw new Error("kill_process only supported on Windows.");
    try {
        let cmd = 'Stop-Process ';
        if (pid) {
            cmd += `-Id ${pid} `;
        } else if (process_name) {
            cmd += `-Name '${process_name.replace(/'/g, "''")}' `;
        } else {
            throw new Error("Must provide process_name or pid.");
        }
        if (force) cmd += '-Force';

        await execAsync(`powershell -Command "${cmd}"`);
        return { status: "success", message: `Terminated process ${process_name || pid}` };
    } catch (e) { throw new Error(`Kill process failed: ${e.message}`); }
}

export async function focusWindow(window_title) {
    if (process.platform !== 'win32') throw new Error("focus_window only supported on Windows.");
    try {
        const safeTitle = window_title.replace(/'/g, "''");
        const psScript = `
        Add-Type @"
        using System;
        using System.Runtime.InteropServices;
        public class Win32 {
            [DllImport("user32.dll")]
            public static extern bool SetForegroundWindow(IntPtr hWnd);
            [DllImport("user32.dll")]
            public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
        }
"@
        $process = Get-Process | Where-Object { $_.MainWindowTitle -like "${safeTitle}" } | Select-Object -First 1
        if ($process) {
            [Win32]::ShowWindow($process.MainWindowHandle, 9)
            [Win32]::SetForegroundWindow($process.MainWindowHandle)
        } else {
            throw "Window title matching '${safeTitle}' not found."
        }
        `;
        await execAsync(`powershell -Command "${psScript}"`);
        return { status: "success", message: `Focused window matching ${safeTitle}` };
    } catch (e) { throw new Error(`Focus failed: ${e.message}`); }
}

export async function getClipboardText() {
    if (process.platform !== 'win32') throw new Error("Clipboard only supported on Windows.");
    try {
        const { stdout } = await execAsync(`powershell -Command "Get-Clipboard"`);
        return { status: "success", text: stdout.trim() };
    } catch (e) { throw new Error(`Failed to get clipboard: ${e.message}`); }
}

export async function setClipboardText(text) {
    if (process.platform !== 'win32') throw new Error("Clipboard only supported on Windows.");
    try {
        const safeText = text.replace(/'/g, "''").replace(/"/g, '""');
        await execAsync(`powershell -Command "Set-Clipboard -Value '${safeText}'"`);
        return { status: "success", message: "Text copied to host clipboard." };
    } catch (e) { throw new Error(`Failed to set clipboard: ${e.message}`); }
}

export async function lockWorkstation() {
    if (process.platform !== 'win32') throw new Error("Lock screen only supported on Windows.");
    try {
        await execAsync('rundll32.exe user32.dll,LockWorkStation');
        return { status: "success", message: "Workstation locked successfully." };
    } catch (e) { throw new Error(`Lock failed: ${e.message}`); }
}

export async function emptyTrash() {
    if (process.platform !== 'win32') throw new Error("Trash only supported on Windows.");
    try {
        await execAsync(`powershell -Command "Clear-RecycleBin -Force -ErrorAction SilentlyContinue"`);
        return { status: "success", message: "Recycle bin emptied." };
    } catch (e) { throw new Error(`Empty trash failed: ${e.message}`); }
}

export async function minimizeAllWindows() {
    if (process.platform !== 'win32') throw new Error("Minimize only supported on Windows.");
    try {
        const psScript = `
        $shell = New-Object -ComObject Shell.Application
        $shell.MinimizeAll()
        `;
        await execAsync(`powershell -Command "${psScript}"`);
        return { status: "success", message: "All windows minimized." };
    } catch (e) { throw new Error(`Minimize failed: ${e.message}`); }
}

export async function setScreenBrightness(level) {
    if (process.platform !== 'win32') throw new Error("Brightness only supported on Windows.");
    try {
        level = Math.max(0, Math.min(100, level));
        const psScript = `(Get-WmiObject -Namespace root/WMI -Class WmiMonitorBrightnessMethods).WmiSetBrightness(1,${level})`;
        await execAsync(`powershell -Command "${psScript}"`);
        return { status: "success", message: `Brightness set to ${level}%` };
    } catch (e) { throw new Error(`Brightness failed (monitor might not support it): ${e.message}`); }
}

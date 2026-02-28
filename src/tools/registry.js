import {
    filesystemDeclarations,
    listDirectory,
    createDirectory,
    readFile,
    writeFile,
    deleteLocalFile,
    renameFile,
    copyFile,
    moveLocalFile
} from './filesystem.js';
import emitter from '../utils/emitter.js';

import {
    gmailDeclarations,
    searchEmails,
    readEmail,
    sendEmail,
    replyToEmail,
    createDraft
} from './gmail.js';

import {
    driveDeclarations,
    searchDrive,
    downloadFile,
    uploadFile,
    moveFile
} from './drive.js';

import {
    calendarDeclarations,
    listCalendarEvents,
    createCalendarEvent,
    deleteCalendarEvent
} from './calendar.js';

import {
    documentDeclarations,
    readPdf,
    readDocx,
    createPdf,
    createDocx,
    sendFileToUser,
    exportChatSummary
} from './documents.js';

import {
    scheduleTask,
    cancelTask
} from '../services/scheduler.js';

import {
    webDeclarations,
    searchWeb,
    fetchWebpage,
    getWeather,
    searchYoutube,
    getNews,
    searchWikipedia
} from './web.js';

import {
    whatsappDeclarations,
    sendWhatsappMessage
} from './whatsapp_tools.js';

import {
    memoryDeclarations,
    storeUserFact,
    recallUserFacts
} from './memory.js';

import {
    linkDeclarations,
    saveSharedLink,
    searchSavedLinks
} from './links.js';

import {
    cybersecurityDeclarations,
    whoisLookup,
    dnsLookup,
    portScan,
    checkPasswordBreach
} from './cybersecurity.js';

import {
    utilityDeclarations,
    getCurrentTime,
    getCryptoPrice,
    generateImage
} from './utilities.js';

import {
    extendedUtilityDeclarations,
    calculateExpression,
    getSystemInfo,
    openOnHost,
    runHostCommand,
    takeScreenshot,
    speakText,
    pressKeyCombination,
    setSystemVolume,
    killProcess,
    focusWindow,
    getClipboardText,
    setClipboardText,
    lockWorkstation,
    emptyTrash,
    minimizeAllWindows,
    setScreenBrightness,
    generatePassword,
    generateUuid,
    hashText,
    encodeBase64,
    decodeBase64,
    convertCurrency,
    getIpInfo,
    getWebsiteStatus,
    getDictionaryDefinition,
    getGithubUser,
    getHackerNewsTop,
    getSpaceStationLocation,
    guessAgeByName,
    guessGenderByName,
    guessNationalityByName,
    getJoke,
    getProgrammingJoke,
    getRandomFact,
    getRandomQuote,
    getCatFact,
    generateQrCode,
    getRandomDogImage
} from './extended_utilities.js';

/**
 * Tool definitions exposed to Gemini
 */
export const toolDeclarations = [
    {
        name: "get_server_time",
        description: "Gets the current server time in ISO 8601 format.",
        parameters: {
            type: "object",
            properties: {},
            required: []
        }
    },
    {
        name: "schedule_task",
        description: "Schedule a task to run periodically or at a specific time using a cron expression.",
        parameters: {
            type: "object",
            properties: {
                cronExpression: { type: "string", description: "The cron expression (e.g., '0 9 * * *' for 9 AM daily)." },
                taskPrompt: { type: "string", description: "The prompt to process when the task triggers." }
            },
            required: ["cronExpression", "taskPrompt"]
        }
    },
    {
        name: "cancel_task",
        description: "Cancel a previously scheduled task using its job ID.",
        parameters: {
            type: "object",
            properties: {
                jobId: { type: "string", description: "The unique job ID of the task to cancel." }
            },
            required: ["jobId"]
        }
    },
    ...filesystemDeclarations,
    ...documentDeclarations,
    ...gmailDeclarations,
    ...driveDeclarations,
    ...calendarDeclarations,
    ...webDeclarations,
    ...memoryDeclarations,
    ...linkDeclarations,
    ...cybersecurityDeclarations,
    ...utilityDeclarations,
    ...extendedUtilityDeclarations,
    ...whatsappDeclarations
];

/**
 * Execute a tool requested by Gemini
 * @param {string} userId The whatsapp userId of the caller
 * @param {string} name Tool name
 * @param {object} args Arguments for the tool
 * @returns {Promise<any>} Response object to pass back to Gemini
 */
export async function executeTool(userId, name, args) {
    try {
        emitter.emit('tool_execution', { tool: name, args });
        switch (name) {
            case "get_server_time":
            case "get_current_time": // New uniform alias mapped to same function
                return await getCurrentTime();
            case "list_directory":
                return await listDirectory(args.target_path);
            case "create_directory": return await createDirectory(args.target_path);
            case "read_file": return await readFile(args.target_path);
            case "write_file": return await writeFile(args.target_path, args.content);
            case "delete_local_file": return await deleteLocalFile(args.target_path);
            case "rename_file": return await renameFile(args.target_path, args.new_name);
            case "copy_file": return await copyFile(args.source_path, args.destination_path);
            case "move_local_file": return await moveLocalFile(args.source_path, args.destination_path);

            case "read_pdf": return await readPdf(args.target_path);
            case "read_docx": return await readDocx(args.target_path);
            case "create_pdf": return await createPdf(args.target_path, args.title, args.content);
            case "create_docx": return await createDocx(args.target_path, args.title, args.content);
            case "send_file_to_user": return await sendFileToUser(userId, args.target_path, args.caption, args.phone_number);
            case "export_chat_summary": return await exportChatSummary(userId);

            case "search_emails": return await searchEmails(args.query, args.maxResults);
            case "read_email":
                return await readEmail(args.messageId);
            case "send_email":
                return await sendEmail(args.to, args.subject, args.body);
            case "reply_to_email":
                return await replyToEmail(args.messageId, args.body);
            case "create_draft":
                return await createDraft(args.to, args.subject, args.body);
            case "search_drive":
                return await searchDrive(args.query);
            case "download_file":
                return await downloadFile(args.fileId, args.destinationPath);
            case "upload_file":
                return await uploadFile(args.sourcePath, args.fileName, args.folderId);
            case "move_file":
                return await moveFile(args.fileId, args.newFolderId);

            // Calendar Tools
            case "list_calendar_events":
                return await listCalendarEvents(args.maxResults);
            case "create_calendar_event":
                return await createCalendarEvent(args.summary, args.description, args.startDateTime, args.endDateTime, args.location);
            case "delete_calendar_event":
                return await deleteCalendarEvent(args.eventId);

            case "schedule_task":
                return { jobId: scheduleTask(userId, args.cronExpression, args.taskPrompt) };
            case "cancel_task":
                return { success: cancelTask(args.jobId) };
            case "search_web":
                return await searchWeb(args.query);
            case "get_news":
                return await getNews(args.query);
            case "search_wikipedia":
                return await searchWikipedia(args.query);
            case "fetch_webpage":
                return await fetchWebpage(args.url);
            case "get_weather":
                return await getWeather(args.location);
            case "search_youtube":
                return await searchYoutube(args.query);
            case "get_crypto_price":
                return await getCryptoPrice(args.symbol);
            case "generate_image":
                return await generateImage(args.prompt);
            case "store_user_fact":
                return await storeUserFact(userId, args.fact, args.category);
            case "recall_user_facts":
                return await recallUserFacts(userId);

            // Extended Utilities
            case "calculate_expression": return await calculateExpression(args.expression);
            case "get_system_info": return await getSystemInfo();
            case "open_on_host": return await openOnHost(args.target);
            case "run_host_command": return await runHostCommand(args.command);
            case "take_screenshot": return await takeScreenshot();
            case "speak_text": return await speakText(args.text);
            case "press_key_combination": return await pressKeyCombination(args.keys, args.delay_ms);
            case "set_system_volume": return await setSystemVolume(args.action);
            case "kill_process": return await killProcess(args.process_name, args.pid, args.force);
            case "focus_window": return await focusWindow(args.window_title);
            case "get_clipboard_text": return await getClipboardText();
            case "set_clipboard_text": return await setClipboardText(args.text);
            case "lock_workstation": return await lockWorkstation();
            case "empty_trash": return await emptyTrash();
            case "minimize_all_windows": return await minimizeAllWindows();
            case "set_screen_brightness": return await setScreenBrightness(args.level);
            case "generate_password": return await generatePassword(args.length);
            case "generate_uuid": return await generateUuid();
            case "hash_text": return await hashText(args.text);

            case "save_shared_link": return await saveSharedLink(userId, args.url, args.user_context);
            case "search_saved_links": return await searchSavedLinks(userId, args.query);

            case "whois_lookup": return await whoisLookup(args.domain);
            case "dns_lookup": return await dnsLookup(args.domain);
            case "port_scan": return await portScan(args.host, args.ports);
            case "check_password_breach": return await checkPasswordBreach(args.password);

            case "encode_base64": return await encodeBase64(args.text);
            case "decode_base64": return await decodeBase64(args.base64);
            case "convert_currency": return await convertCurrency(args.from_currency, args.to_currency, args.amount);
            case "get_ip_info": return await getIpInfo(args.ip_or_domain);
            case "get_website_status": return await getWebsiteStatus(args.url);
            case "get_dictionary_definition": return await getDictionaryDefinition(args.word);
            case "get_github_user": return await getGithubUser(args.username);
            case "get_hacker_news_top": return await getHackerNewsTop();
            case "get_space_station_location": return await getSpaceStationLocation();

            case "send_whatsapp_message": return await sendWhatsappMessage(args.phone_number, args.message);

            case "guess_age_by_name": return await guessAgeByName(args.name);
            case "guess_gender_by_name": return await guessGenderByName(args.name);
            case "guess_nationality_by_name": return await guessNationalityByName(args.name);
            case "get_joke": return await getJoke();
            case "get_programming_joke": return await getProgrammingJoke();
            case "get_random_fact": return await getRandomFact();
            case "get_random_quote": return await getRandomQuote();
            case "get_cat_fact": return await getCatFact();
            case "generate_qr_code": return await generateQrCode(args.data);
            case "get_random_dog_image": return await getRandomDogImage();

            default:
                throw new Error(`Unknown tool: ${name}`);
        }
    } catch (error) {
        console.error(`Error executing tool ${name}:`, error);
        return { error: error.message };
    }
}

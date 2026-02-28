import cron from 'node-cron';
import { AgentCore } from '../agent/core.js';
import { getUserTier } from '../config/env.js';

// Simple in-memory jobs list to allow status/cancellation.
// In a full production system this should also persist to SQLite.
const activeJobs = new Map();

export const initScheduler = () => {
    console.log('Task Scheduler initialized ✅');
    // E.g., a systemic job could go here.
};

/**
 * Schedule a task to run periodically or at a specific time (cron syntax).
 * The task executes a simulated prompt injection into the AgentCore.
 * 
 * @param {string} userId The WhatsApp number to send the result back to.
 * @param {string} cronExpression The cron schedule.
 * @param {string} taskPrompt The prompt to feed to the agent (e.g., "Check emails and summarize").
 * @returns {string} The job ID.
 */
export const scheduleTask = (userId, cronExpression, taskPrompt) => {
    const tier = getUserTier(userId);
    if (tier !== 'OWNER') {
        throw new Error("Only the owner can schedule tasks.");
    }

    if (!cron.validate(cronExpression)) {
        throw new Error(`Invalid cron expression: ${cronExpression}`);
    }

    const jobId = Date.now().toString();

    const task = cron.schedule(cronExpression, async () => {
        console.log(`[Scheduler] Running job ${jobId} for user ${userId}: ${taskPrompt}`);
        try {
            // Note: In the real WhatsApp bot, to send a message back unprompted, 
            // you'd need the WhatsApp client instance. To avoid circular deps,
            // we'll rely on our integration injecting it, or rely on a pub/sub event.
            // For now, we will simulate the processing.
            // A more robust app would emit an event here: `whatsappClient.sendMessage(userId, reply)`.
            // We'll leave the actual sending to be handled by an event emitter if necessary.

            console.log(`[Scheduler] Simulating processing for: ${taskPrompt}`);
            // await AgentCore.processMessage(userId, taskPrompt);
        } catch (error) {
            console.error(`[Scheduler] Job ${jobId} failed:`, error);
        }
    });

    activeJobs.set(jobId, task);
    return jobId;
};

export const cancelTask = (jobId) => {
    const task = activeJobs.get(jobId);
    if (task) {
        task.stop();
        activeJobs.delete(jobId);
        return true;
    }
    return false;
};

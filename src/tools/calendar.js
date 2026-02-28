import { google } from 'googleapis';
import { oAuth2Client, authorize } from '../services/googleAuth.js';

const calendar = google.calendar({ version: 'v3', auth: oAuth2Client });

export const calendarDeclarations = [
    {
        name: "list_calendar_events",
        description: "Fetches upcoming events from the user's primary Google Calendar.",
        parameters: {
            type: "object",
            properties: {
                maxResults: { type: "number", description: "Number of events to retrieve (default 10, max 50)" }
            },
            required: []
        }
    },
    {
        name: "create_calendar_event",
        description: "Schedules a new event, meeting, or reminder on the Google Calendar. Dates must be in full ISO format.",
        parameters: {
            type: "object",
            properties: {
                summary: { type: "string", description: "Title of the event" },
                description: { type: "string" },
                startDateTime: { type: "string", description: "ISO 8601 formatted start time (e.g. '2026-02-23T10:00:00+05:30')" },
                endDateTime: { type: "string", description: "ISO 8601 formatted end time (e.g. '2026-02-23T11:00:00+05:30')" },
                location: { type: "string" }
            },
            required: ["summary", "startDateTime", "endDateTime"]
        }
    },
    {
        name: "delete_calendar_event",
        description: "Cancels/deletes an event from the Google Calendar.",
        parameters: {
            type: "object",
            properties: {
                eventId: { type: "string", description: "The unique ID of the event to delete." }
            },
            required: ["eventId"]
        }
    }
];

export async function listCalendarEvents(maxResults = 10) {
    if (!(await authorize())) throw new Error("Google API Not Authorized.");

    try {
        const response = await calendar.events.list({
            calendarId: 'primary',
            timeMin: new Date().toISOString(),
            maxResults: Math.min(maxResults, 50),
            singleEvents: true,
            orderBy: 'startTime',
        });

        const events = response.data.items;
        if (!events || events.length === 0) {
            return "No upcoming events found.";
        }

        return events.map(e => ({
            id: e.id,
            summary: e.summary,
            start: e.start.dateTime || e.start.date,
            end: e.end.dateTime || e.end.date,
            status: e.status,
            link: e.htmlLink
        }));
    } catch (e) {
        throw new Error(`Failed to fetch calendar events: ${e.message}`);
    }
}

export async function createCalendarEvent(summary, description, startDateTime, endDateTime, location) {
    if (!(await authorize())) throw new Error("Google API Not Authorized.");

    const event = {
        summary: summary,
        description: description,
        location: location,
        start: { dateTime: startDateTime },
        end: { dateTime: endDateTime }
    };

    try {
        const response = await calendar.events.insert({
            calendarId: 'primary',
            resource: event,
        });
        return {
            status: "success",
            message: "Event scheduled successfully.",
            eventUrl: response.data.htmlLink,
            eventId: response.data.id
        };
    } catch (e) {
        throw new Error(`Failed to create calendar event: ${e.message}`);
    }
}

export async function deleteCalendarEvent(eventId) {
    if (!(await authorize())) throw new Error("Google API Not Authorized.");

    try {
        await calendar.events.delete({
            calendarId: 'primary',
            eventId: eventId
        });
        return { status: "success", message: `Event ${eventId} successfully deleted.` };
    } catch (e) {
        throw new Error(`Failed to delete calendar event: ${e.message}`);
    }
}

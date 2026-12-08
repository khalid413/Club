/** Escapes a text value for an iCalendar property. */
const escapeText = (value) =>
    String(value ?? "")
        .replace(/\\/g, "\\\\")
        .replace(/\n/g, "\\n")
        .replace(/[,;]/g, (character) => "\\" + character);

/** Formats a date as an iCalendar UTC timestamp, e.g. 20261205T170000Z. */
const stamp = (date) =>
    date
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d{3}/, "");

/**
 * Builds an iCalendar (.ics) file for one activity.
 * The club publishes a start time only, so the event lasts two hours.
 *
 * @param {{ title: string, description?: string, location?: string, start: Date, url: string }} event
 * @returns {string}
 */
export function buildIcs({ title, description, location, start, url }) {
    const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
    return [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Club Elite des Jeunes//Website//EN",
        "BEGIN:VEVENT",
        `UID:${stamp(start)}-${escapeText(url)}`,
        `DTSTAMP:${stamp(new Date())}`,
        `DTSTART:${stamp(start)}`,
        `DTEND:${stamp(end)}`,
        `SUMMARY:${escapeText(title)}`,
        description && `DESCRIPTION:${escapeText(description)}`,
        location && `LOCATION:${escapeText(location)}`,
        `URL:${url}`,
        "END:VEVENT",
        "END:VCALENDAR",
    ]
        .filter(Boolean)
        .join("\r\n");
}

/** The club publishes a start time only, so every calendar entry lasts two hours. */
const eventEnd = (start) => new Date(start.getTime() + 2 * 60 * 60 * 1000);

/**
 * Link that opens Google Calendar (web or app) with the event already filled in.
 *
 * @param {{ title: string, description?: string, location?: string, start: Date, url: string }} event
 */
export function googleCalendarUrl({
    title,
    description,
    location,
    start,
    url,
}) {
    const query = new URLSearchParams({
        action: "TEMPLATE",
        text: title,
        dates: `${stamp(start)}/${stamp(eventEnd(start))}`,
        details: [description, url].filter(Boolean).join("\n\n"),
    });
    if (location) query.set("location", location);
    return "https://calendar.google.com/calendar/render?" + query;
}

/**
 * Link that opens Outlook on the web with the event already filled in.
 *
 * @param {{ title: string, description?: string, location?: string, start: Date, url: string }} event
 */
export function outlookCalendarUrl({
    title,
    description,
    location,
    start,
    url,
}) {
    const query = new URLSearchParams({
        path: "/calendar/action/compose",
        rru: "addevent",
        subject: title,
        startdt: start.toISOString(),
        enddt: eventEnd(start).toISOString(),
        body: [description, url].filter(Boolean).join("\n\n"),
    });
    if (location) query.set("location", location);
    return "https://outlook.live.com/calendar/0/deeplink/compose?" + query;
}

/** Downloads the calendar file in the browser. */
export function downloadIcs(filename, content) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
        new Blob([content], { type: "text/calendar;charset=utf-8" }),
    );
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
}

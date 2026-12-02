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

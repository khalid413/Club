import React from "react";
import { CalendarDays, Globe, MapPin, Users } from "lucide-react";
import { useLocale, localeTag } from "./i18n";
import { siteText } from "./siteWords";

/** Open events (no invited members): the ones the public website shows. */
export default function PublicEvents({ events }) {
    const locale = useLocale(),
        tr = (key) => siteText(locale, key);
    if (events === null) {
        return <p className="muted">{tr("Loading…")}</p>;
    }
    const format = (event) =>
        event.starts_at
            ? new Intl.DateTimeFormat(localeTag(), {
                  dateStyle: "medium",
                  timeStyle: "short",
              }).format(new Date(event.starts_at))
            : tr("Date coming soon");
    return (
        <section className="public-events">
            <p className="form-help">
                <Globe size={15} aria-hidden="true" />
                {tr(
                    "These open events appear on the public website. Create or edit them from the Events page; events with invited members stay private.",
                )}
            </p>
            {events.length === 0 && (
                <p className="muted">{tr("No open events yet.")}</p>
            )}
            <ul className="public-event-list">
                {events.map((event) => (
                    <li key={event.id}>
                        <strong>
                            {event.translations?.[locale]?.title || event.title}
                        </strong>
                        <span>
                            <CalendarDays size={14} aria-hidden="true" />
                            {format(event)}
                        </span>
                        {event.location && (
                            <span>
                                <MapPin size={14} aria-hidden="true" />
                                {event.location}
                            </span>
                        )}
                        <span>
                            <Users size={14} aria-hidden="true" />
                            {event.bookings_count}
                            {event.capacity ? " / " + event.capacity : ""}
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
}

import React, { useState } from "react";
import Pic from "../components/Pic";
import {
    ArrowRight,
    CalendarDays,
    CalendarPlus,
    Check,
    Clock3,
    Link2,
    MapPin,
    MessageCircle,
    Users,
} from "lucide-react";
import { useSite } from "../context";
import { clubName, reveal } from "../lib";
import {
    buildIcs,
    downloadIcs,
    googleCalendarUrl,
    outlookCalendarUrl,
} from "../ics";
import SplitHeading from "../components/SplitHeading";
import Lightbox from "../components/Lightbox";
import Countdown from "../components/Countdown";
import ReadMore from "../components/ReadMore";
import SectionHead from "../components/SectionHead";
import Cards from "../components/Cards";
import Join from "../components/Join";
import EventCoordinators from "../components/EventCoordinators";

/** One activity: navy hero with the date, countdown and actions, then details and sharing. */
export default function ActivityDetail({ record }) {
    const {
        tr,
        href,
        text,
        cover,
        data,
        list,
        isUpcoming,
        toDate,
        formatDate,
        displayDate,
        displayTime,
    } = useSite();
    const [copied, setCopied] = useState(false);
    const past = record.starts_at && new Date(record.starts_at) < new Date();
    const time = record.starts_at && displayTime(record.starts_at);
    const [photo, setPhoto] = useState(null);
    const eventQuery = record.event_id ? "&event=" + record.event_id : "";
    const takePartLink = data.has_space
        ? href("/space") + "&page=events" + eventQuery
        : href("/space") + "&register=1" + eventQuery;
    const fullyBooked = record.capacity && record.places_left === 0;
    const photos = record.photos || [];
    const related = list("activity")
        .filter((activity) => activity.id !== record.id && isUpcoming(activity))
        .slice(0, 3);
    const pageUrl = location.origin + location.pathname;
    const title = text(record).title;

    const calendarEvent = () => ({
        title,
        description: text(record).summary,
        location: record.location,
        start: toDate(record.starts_at),
        url: pageUrl,
    });
    const addToCalendar = () =>
        downloadIcs(`${record.slug}.ics`, buildIcs(calendarEvent()));
    const [calendarMenu, setCalendarMenu] = useState(false);
    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(pageUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch {
            /* Clipboard is unavailable (insecure context): the WhatsApp link still works. */
        }
    };

    return (
        <>
            <section className="page-hero activity-page-hero">
                <div className="site-container activity-hero-grid">
                    <div className="activity-heading page-hero-inner">
                        <p className="site-crumbs" {...reveal(0)}>
                            <a href={href("/")}>{clubName}</a>
                            <span aria-hidden="true">/</span>
                            <a href={href("/activities")}>{tr("Events")}</a>
                        </p>
                        <span
                            className={
                                "activity-status" + (past ? " is-past" : "")
                            }
                            {...reveal(0)}
                        >
                            {tr(past ? "Past event" : "Upcoming")}
                        </span>
                        <SplitHeading as="h1">{title}</SplitHeading>
                        {record.event_id && !past && (
                            <p className="activity-open" {...reveal(1)}>
                                <Users size={16} aria-hidden="true" />
                                {record.capacity
                                    ? fullyBooked
                                        ? tr("Fully booked")
                                        : record.places_left +
                                          " " +
                                          tr("places left")
                                    : tr(
                                          "Open to every member, no limit on places.",
                                      )}
                            </p>
                        )}
                        <dl className="activity-facts" {...reveal(1)}>
                            <div>
                                <dt>
                                    <CalendarDays size={16} />
                                    {tr("Date")}
                                </dt>
                                <dd>
                                    {record.starts_at
                                        ? displayDate(record.starts_at)
                                        : tr("Date coming soon")}
                                </dd>
                            </div>
                            {time && (
                                <div>
                                    <dt>
                                        <Clock3 size={16} />
                                        {tr("Time · Morocco")}
                                    </dt>
                                    <dd>{time}</dd>
                                </div>
                            )}
                            {record.location && (
                                <div>
                                    <dt>
                                        <MapPin size={16} />
                                        {tr("Location")}
                                    </dt>
                                    <dd>{record.location}</dd>
                                </div>
                            )}
                        </dl>
                        {record.starts_at && !past && (
                            <div {...reveal(2)}>
                                <Countdown to={record.starts_at} />
                            </div>
                        )}
                        {!past && (
                            <div className="site-hero-actions" {...reveal(3)}>
                                {!fullyBooked && (
                                    <a
                                        className="site-button white"
                                        href={takePartLink}
                                    >
                                        {tr(
                                            data.has_space
                                                ? "Reserve in my space"
                                                : "Join the club",
                                        )}
                                        <ArrowRight
                                            size={18}
                                            aria-hidden="true"
                                        />
                                    </a>
                                )}
                                {record.starts_at && (
                                    <div className="calendar-choice">
                                        <button
                                            type="button"
                                            className="site-text-link on-dark"
                                            aria-expanded={calendarMenu}
                                            onClick={() =>
                                                setCalendarMenu(!calendarMenu)
                                            }
                                        >
                                            <CalendarPlus
                                                size={16}
                                                aria-hidden="true"
                                            />
                                            {tr("Add to calendar")}
                                        </button>
                                        {calendarMenu && (
                                            <ul
                                                className="calendar-choice-menu"
                                                onClick={() =>
                                                    setCalendarMenu(false)
                                                }
                                            >
                                                <li>
                                                    <a
                                                        href={googleCalendarUrl(
                                                            calendarEvent(),
                                                        )}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                    >
                                                        Google Calendar
                                                    </a>
                                                </li>
                                                <li>
                                                    <a
                                                        href={outlookCalendarUrl(
                                                            calendarEvent(),
                                                        )}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                    >
                                                        Outlook
                                                    </a>
                                                </li>
                                                <li>
                                                    <button
                                                        type="button"
                                                        onClick={addToCalendar}
                                                    >
                                                        {tr(
                                                            "Apple Calendar or file (.ics)",
                                                        )}
                                                    </button>
                                                </li>
                                            </ul>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                    {cover(record) ? (
                        <figure
                            className="activity-visual has-photo"
                            {...reveal(1, "image")}
                        >
                            <Pic
                                sizes="100vw"
                                src={cover(record)}
                                alt={title}
                            />
                        </figure>
                    ) : (
                        <div
                            className="activity-visual date-card"
                            {...reveal(1)}
                        >
                            {record.starts_at ? (
                                <>
                                    <span className="date-card-weekday">
                                        {formatDate(record.starts_at, {
                                            weekday: "long",
                                        })}
                                    </span>
                                    <strong>
                                        {formatDate(record.starts_at, {
                                            day: "numeric",
                                        })}
                                    </strong>
                                    <span className="date-card-month">
                                        {formatDate(record.starts_at, {
                                            month: "long",
                                            year: "numeric",
                                        })}
                                    </span>
                                    {time && (
                                        <span className="date-card-time">
                                            {time}
                                        </span>
                                    )}
                                </>
                            ) : (
                                <strong className="is-soon">
                                    {tr("Soon")}
                                </strong>
                            )}
                        </div>
                    )}
                </div>
            </section>
            <section className="site-container activity-story">
                <div className="activity-description" {...reveal()}>
                    <h2>{tr("About this event")}</h2>
                    <ReadMore
                        paragraphs={(
                            text(record).body ||
                            text(record).summary ||
                            ""
                        ).split("\n\n")}
                    />
                </div>
                <aside className="activity-invitation" {...reveal(1)}>
                    <h2>
                        {tr(
                            past
                                ? "This event has taken place"
                                : "How to take part",
                        )}
                    </h2>
                    <p>
                        {tr(
                            past
                                ? "See what is coming next on the club agenda."
                                : "Join the club, then reserve your place from your member space.",
                        )}
                    </p>
                    {past && record.album_slug && (
                        <a
                            className="site-button"
                            href={href("/albums/" + record.album_slug)}
                        >
                            {tr("See the photos")}
                            <ArrowRight size={16} aria-hidden="true" />
                        </a>
                    )}
                    <a
                        className="site-text-link"
                        href={past ? href("/activities") : takePartLink}
                    >
                        {tr(
                            past
                                ? "Events"
                                : data.has_space
                                  ? "Reserve in my space"
                                  : "Join the club",
                        )}
                        <ArrowRight size={16} aria-hidden="true" />
                    </a>
                    <div className="share-row">
                        <span>{tr("Share")}</span>
                        <a
                            href={`https://wa.me/?text=${encodeURIComponent(`${title} ${pageUrl}`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={tr("Share on WhatsApp")}
                        >
                            <MessageCircle size={18} aria-hidden="true" />
                        </a>
                        <button
                            type="button"
                            onClick={copyLink}
                            aria-label={tr(
                                copied ? "Link copied" : "Copy the link",
                            )}
                        >
                            {copied ? (
                                <Check size={18} aria-hidden="true" />
                            ) : (
                                <Link2 size={18} aria-hidden="true" />
                            )}
                        </button>
                    </div>
                </aside>
            </section>
            <EventCoordinators coordinators={record.coordinators} />
            {photos.length > 0 && (
                <section className="site-container album-photos">
                    <h2 className="event-photos-title" {...reveal()}>
                        {tr("Photos")}
                    </h2>
                    <div className="site-gallery">
                        {photos.map((p, i) => (
                            <button
                                key={p.id}
                                onClick={() => setPhoto(i)}
                                aria-label={title}
                                {...reveal(i % 3, "image")}
                            >
                                <Pic src={p.url} alt={title} loading="lazy" />
                            </button>
                        ))}
                    </div>
                    {photo !== null && (
                        <Lightbox
                            photos={photos}
                            index={photo}
                            setIndex={setPhoto}
                            close={() => setPhoto(null)}
                        />
                    )}
                </section>
            )}
            {related.length > 0 && (
                <section className="site-band">
                    <div className="site-container site-section">
                        <SectionHead
                            title={tr("Other upcoming events")}
                            link={href("/activities")}
                            label={tr("Full agenda")}
                        />
                        <Cards records={related} />
                    </div>
                </section>
            )}
            <Join />
        </>
    );
}

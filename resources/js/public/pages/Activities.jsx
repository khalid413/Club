import React, { Suspense, lazy, useState } from "react";
import { ArrowRight, CalendarDays, List } from "lucide-react";
import { useSite } from "../context";
import { contentUrl } from "../../siteWords";
import { clubName, emptyMessages, intros, reveal } from "../lib";
import SplitHeading from "../components/SplitHeading";
import Countdown from "../components/Countdown";
import Cards from "../components/Cards";
import Join from "../components/Join";

/** The calendar is only needed when the visitor asks for it. */
const ActivityCalendar = lazy(() => import("../components/ActivityCalendar"));

const filters = ["All", "Upcoming", "Past"];
const views = [
    ["list", "List", List],
    ["calendar", "Calendar", CalendarDays],
];

/** Filter and view live in the address (?filter=upcoming&view=calendar) so they can be shared. */
const fromAddress = (name, allowed, fallback) => {
    const requested = new URLSearchParams(location.search).get(name);
    return allowed.find((item) => item.toLowerCase() === requested) ?? fallback;
};
const remember = (name, value, fallback) => {
    const url = new URL(location.href);
    if (value === fallback) url.searchParams.delete(name);
    else url.searchParams.set(name, value.toLowerCase());
    history.replaceState(null, "", url);
};

/**
 * Activities listing: a navy hero with the next activity and a live countdown,
 * then the full agenda as cards or as a month calendar.
 */
export default function Activities() {
    const {
        tr,
        href,
        text,
        list,
        isUpcoming,
        displayDate,
        displayTime,
        formatDate,
    } = useSite();
    const activities = list("activity");
    const next = activities.find(
        (activity) =>
            activity.starts_at && new Date(activity.starts_at) >= new Date(),
    );
    const [filter, setFilter] = useState(() =>
        fromAddress("filter", filters, "All"),
    );
    const [view, setView] = useState(() =>
        fromAddress(
            "view",
            views.map(([key]) => key),
            "list",
        ),
    );
    const records = activities.filter(
        (activity) =>
            filter === "All" ||
            isUpcoming(activity) === (filter === "Upcoming"),
    );
    return (
        <>
            <section className="page-hero activities-hero">
                <div className="site-container page-hero-inner">
                    <p className="site-crumbs" {...reveal(0)}>
                        <a href={href("/")}>{clubName}</a>
                        <span aria-hidden="true">/</span>
                        <span>{tr("Events")}</span>
                    </p>
                    <SplitHeading as="h1">
                        {tr(intros.activities[0])}
                    </SplitHeading>
                    <p className="site-lead" {...reveal(1)}>
                        {tr(intros.activities[1])}
                    </p>
                </div>
                <div className="site-container">
                    {next ? (
                        <a
                            className="next-up"
                            href={href(contentUrl(next))}
                            {...reveal(2)}
                        >
                            <span className="next-up-label">
                                {tr("Next up")}
                            </span>
                            <span className="next-up-title">
                                {text(next).title}
                            </span>
                            <span className="next-up-meta">
                                {formatDate(next.starts_at, {
                                    weekday: "long",
                                })}{" "}
                                · {displayDate(next.starts_at)} ·{" "}
                                {displayTime(next.starts_at)}
                                {next.location && ` · ${next.location}`}
                            </span>
                            <Countdown to={next.starts_at} />
                            <span className="next-up-link">
                                {tr("Read more")}
                                <ArrowRight size={18} aria-hidden="true" />
                            </span>
                        </a>
                    ) : (
                        <p className="next-up is-empty" {...reveal(2)}>
                            {tr(emptyMessages.activities)}
                        </p>
                    )}
                </div>
            </section>
            <section className="site-container site-listing">
                <h2 className="visually-hidden">{tr("Events")}</h2>
                <div className="activities-toolbar" {...reveal()}>
                    <div
                        className="site-filters"
                        role="group"
                        aria-label={tr("Filter events")}
                    >
                        {filters.map((key) => (
                            <button
                                key={key}
                                aria-pressed={filter === key}
                                onClick={() => {
                                    setFilter(key);
                                    remember("filter", key, "All");
                                }}
                            >
                                {tr(key)}
                            </button>
                        ))}
                    </div>
                    <div
                        className="view-toggle"
                        role="group"
                        aria-label={tr("View")}
                    >
                        {views.map(([key, label, Icon]) => (
                            <button
                                key={key}
                                aria-pressed={view === key}
                                onClick={() => {
                                    setView(key);
                                    remember("view", key, "list");
                                }}
                            >
                                <Icon size={16} aria-hidden="true" />
                                {tr(label)}
                            </button>
                        ))}
                    </div>
                </div>
                {view === "calendar" ? (
                    <Suspense fallback={null}>
                        <ActivityCalendar activities={records} />
                    </Suspense>
                ) : records.length ? (
                    <Cards records={records} />
                ) : (
                    <p className="site-empty">{tr(emptyMessages.activities)}</p>
                )}
            </section>
            <Join />
        </>
    );
}

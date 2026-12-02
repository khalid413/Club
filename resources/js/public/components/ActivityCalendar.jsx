import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useSite } from "../context";
import { localeTags } from "../lib";
import Agenda from "./Agenda";

/** Calendar day key ("2026-12-10") of a date, in Morocco's time zone. */
const dayKey = (date) =>
    new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Casablanca",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(date);

/**
 * Month calendar of the club activities. Days with an activity carry a dot;
 * choosing one lists that day's activities underneath. Weeks start on Monday.
 *
 * @param {{ activities: object[] }} props Activities, dated or not.
 */
export default function ActivityCalendar({ activities }) {
    const { tr, locale, toDate } = useSite();
    const byDay = useMemo(() => {
        const days = {};
        activities
            .filter((activity) => activity.starts_at)
            .forEach((activity) => {
                const key = dayKey(toDate(activity.starts_at));
                (days[key] ||= []).push(activity);
            });
        return days;
    }, [activities]);
    const todayKey = dayKey(new Date());
    const firstKey =
        Object.keys(byDay)
            .sort()
            .find((key) => key >= todayKey) ?? todayKey;
    const [cursor, setCursor] = useState({
        year: Number(firstKey.slice(0, 4)),
        month: Number(firstKey.slice(5, 7)) - 1,
    });
    const [selected, setSelected] = useState(byDay[firstKey] ? firstKey : null);

    const tag = localeTags[locale];
    const monthLabel = new Intl.DateTimeFormat(tag, {
        timeZone: "UTC",
        month: "long",
        year: "numeric",
    }).format(new Date(Date.UTC(cursor.year, cursor.month, 1)));
    const weekdays = Array.from({ length: 7 }, (_, index) =>
        new Intl.DateTimeFormat(tag, {
            timeZone: "UTC",
            weekday: "short",
        }).format(new Date(Date.UTC(2024, 0, 1 + index))),
    );
    const leading =
        (new Date(Date.UTC(cursor.year, cursor.month, 1)).getUTCDay() + 6) % 7;
    const length = new Date(
        Date.UTC(cursor.year, cursor.month + 1, 0),
    ).getUTCDate();
    const cells = [
        ...Array.from({ length: leading }, () => null),
        ...Array.from({ length: length }, (_, index) => index + 1),
    ];
    const keyOf = (day) =>
        `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const move = (by) => {
        const date = new Date(Date.UTC(cursor.year, cursor.month + by, 1));
        setCursor({ year: date.getUTCFullYear(), month: date.getUTCMonth() });
        setSelected(null);
    };
    const dayLabel = (day) =>
        new Intl.DateTimeFormat(tag, {
            timeZone: "UTC",
            dateStyle: "full",
        }).format(new Date(Date.UTC(cursor.year, cursor.month, day)));

    return (
        <div className="activity-calendar">
            <div className="calendar-head">
                <button
                    type="button"
                    onClick={() => move(-1)}
                    aria-label={tr("Previous month")}
                >
                    <ChevronLeft size={20} aria-hidden="true" />
                </button>
                <h2 aria-live="polite">{monthLabel}</h2>
                <button
                    type="button"
                    onClick={() => move(1)}
                    aria-label={tr("Next month")}
                >
                    <ChevronRight size={20} aria-hidden="true" />
                </button>
            </div>
            <div className="calendar-grid" role="grid" aria-label={monthLabel}>
                {weekdays.map((weekday) => (
                    <span className="calendar-weekday" key={weekday}>
                        {weekday}
                    </span>
                ))}
                {cells.map((day, index) => {
                    if (day === null) return <span key={"blank-" + index} />;
                    const key = keyOf(day);
                    const count = byDay[key]?.length ?? 0;
                    const classes =
                        "calendar-day" +
                        (key === todayKey ? " is-today" : "") +
                        (key === selected ? " is-selected" : "");
                    return count ? (
                        <button
                            type="button"
                            key={key}
                            className={classes + " has-activity"}
                            aria-pressed={key === selected}
                            aria-label={`${dayLabel(day)}, ${count}`}
                            onClick={() => setSelected(key)}
                        >
                            {day}
                            <i aria-hidden="true" />
                        </button>
                    ) : (
                        <span key={key} className={classes}>
                            {day}
                        </span>
                    );
                })}
            </div>
            <div className="calendar-day-list">
                {selected ? (
                    <Agenda records={byDay[selected]} />
                ) : (
                    <p className="site-empty">
                        {tr("Choose a highlighted day to see its events.")}
                    </p>
                )}
            </div>
        </div>
    );
}

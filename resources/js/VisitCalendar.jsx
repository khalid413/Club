import React, { useEffect, useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { localeTag, t } from "./i18n";
import "../css/visit-calendar.css";

/** Calendar day key ("2026-12-10") of now, in Morocco's time zone. */
const todayKey = () =>
    new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Casablanca",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());

const timeOf = (value) =>
    value.includes("T")
        ? new Date(value).toLocaleTimeString(localeTag(), {
              timeZone: "Africa/Casablanca",
              hour: "2-digit",
              minute: "2-digit",
          })
        : value.slice(11, 16);

/**
 * Month calendar of a member's own visits: days they were present are filled
 * in blue, days they were absent in red, every other day stays plain.
 * Weeks start on Monday.
 *
 * @param {{ visits: { id: number, day: string, checked_in_at: string }[], api: Function, liveTick?: number }} props
 */
export default function VisitCalendar({ visits, api, liveTick = 0 }) {
    const today = todayKey();
    const [absences, setAbsences] = useState([]);
    useEffect(() => {
        api("absences")
            .then((data) => setAbsences(data.absences))
            .catch(() => {});
    }, [liveTick]);
    const absentOn = useMemo(() => {
        const days = {};
        absences.forEach((absence) => {
            if (absence.day <= today) days[absence.day] = absence;
        });
        return days;
    }, [absences, today]);
    const byDay = useMemo(() => {
        const days = {};
        visits.forEach((visit) => {
            days[visit.day] ||= visit;
        });
        return days;
    }, [visits]);
    const [cursor, setCursor] = useState({
        year: Number(today.slice(0, 4)),
        month: Number(today.slice(5, 7)) - 1,
    });
    const [selected, setSelected] = useState(null);

    const tag = localeTag();
    const monthStart = new Date(Date.UTC(cursor.year, cursor.month, 1));
    const monthLabel = new Intl.DateTimeFormat(tag, {
        timeZone: "UTC",
        month: "long",
        year: "numeric",
    }).format(monthStart);
    const weekdays = Array.from({ length: 7 }, (_, index) =>
        new Intl.DateTimeFormat(tag, {
            timeZone: "UTC",
            weekday: "short",
        }).format(new Date(Date.UTC(2024, 0, 1 + index))),
    );
    const leading = (monthStart.getUTCDay() + 6) % 7;
    const length = new Date(
        Date.UTC(cursor.year, cursor.month + 1, 0),
    ).getUTCDate();
    const prefix = `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}`;
    const keyOf = (day) => `${prefix}-${String(day).padStart(2, "0")}`;
    const presentThisMonth = Object.keys(byDay).filter((key) =>
        key.startsWith(prefix),
    ).length;
    const atCurrentMonth = prefix >= today.slice(0, 7);
    const move = (by) => {
        const date = new Date(Date.UTC(cursor.year, cursor.month + by, 1));
        setCursor({ year: date.getUTCFullYear(), month: date.getUTCMonth() });
        setSelected(null);
    };
    const longDay = (key) =>
        new Intl.DateTimeFormat(tag, {
            timeZone: "UTC",
            weekday: "long",
            day: "numeric",
            month: "long",
        }).format(new Date(key + "T12:00:00Z"));
    const chosen = selected ? byDay[selected] : null;
    const chosenAbsence = selected ? absentOn[selected] : null;

    return (
        <section className="panel visit-calendar">
            <div className="visit-calendar-head">
                <div>
                    <h3>{t("My visits")}</h3>
                    <p aria-live="polite">
                        {t("{count} days present in {month}", {
                            count: presentThisMonth,
                            month: monthLabel,
                        })}
                    </p>
                </div>
                <div className="visit-calendar-nav">
                    <button
                        type="button"
                        className="icon-button"
                        onClick={() => move(-1)}
                        aria-label={t("Previous month")}
                    >
                        <ChevronLeft size={18} aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        className="icon-button"
                        onClick={() => move(1)}
                        disabled={atCurrentMonth}
                        aria-label={t("Next month")}
                    >
                        <ChevronRight size={18} aria-hidden="true" />
                    </button>
                </div>
            </div>
            <h4 className="visit-calendar-month">{monthLabel}</h4>
            <div className="visit-grid" role="grid" aria-label={monthLabel}>
                {weekdays.map((weekday) => (
                    <span className="visit-weekday" key={weekday}>
                        {weekday}
                    </span>
                ))}
                {Array.from({ length: leading }, (_, index) => (
                    <span key={"blank-" + index} />
                ))}
                {Array.from({ length: length }, (_, index) => {
                    const day = index + 1;
                    const key = keyOf(day);
                    const present = Boolean(byDay[key]);
                    const absent = !present && Boolean(absentOn[key]);
                    const classes =
                        "visit-day" +
                        (key === today ? " is-today" : "") +
                        (key > today ? " is-future" : "") +
                        (present ? " is-present" : "") +
                        (absent ? " is-absent" : "") +
                        (key === selected ? " is-selected" : "");
                    return present || absent ? (
                        <button
                            type="button"
                            key={key}
                            className={classes}
                            aria-pressed={key === selected}
                            aria-label={`${longDay(key)}, ${t(present ? "Present" : "Absent")}`}
                            onClick={() =>
                                setSelected(key === selected ? null : key)
                            }
                        >
                            {day}
                            {present ? (
                                <Check size={10} strokeWidth={3} aria-hidden="true" />
                            ) : (
                                <X size={10} strokeWidth={3} aria-hidden="true" />
                            )}
                        </button>
                    ) : (
                        <span key={key} className={classes}>
                            {day}
                        </span>
                    );
                })}
            </div>
            <div className="visit-detail" aria-live="polite">
                {chosen ? (
                    <>
                        <span className="visit-detail-icon">
                            <Check size={16} aria-hidden="true" />
                        </span>
                        <div>
                            <strong>{longDay(selected)}</strong>
                            <small>
                                {t("Checked in at")}{" "}
                                {timeOf(chosen.checked_in_at)}
                            </small>
                        </div>
                    </>
                ) : chosenAbsence ? (
                    <>
                        <span className="visit-detail-icon is-absent">
                            <X size={16} aria-hidden="true" />
                        </span>
                        <div>
                            <strong>{longDay(selected)}</strong>
                            <small>
                                {t("Absent")} ·{" "}
                                {t(
                                    {
                                        unexcused: "Unjustified",
                                        pending: "To review",
                                        excused: "Justified",
                                    }[chosenAbsence.status],
                                )}
                            </small>
                        </div>
                    </>
                ) : (
                    <small>
                        {presentThisMonth
                            ? t("Tap a coloured day for details.")
                            : t("No visits recorded this month.")}
                    </small>
                )}
            </div>
            <div className="visit-legend">
                <span>
                    <i className="legend-present" />
                    {t("Present")}
                </span>
                <span>
                    <i className="legend-absent" />
                    {t("Absent")}
                </span>
                <span>
                    <i className="legend-today" />
                    {t("Today")}
                </span>
            </div>
        </section>
    );
}

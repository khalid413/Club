import React, { useEffect, useState } from "react";
import {
    CalendarCheck2,
    CalendarClock,
    CalendarX2,
    Check,
    Lock,
    LockOpen,
    Plus,
    Send,
    X,
} from "lucide-react";
import { t, localeTag } from "./i18n";
import Avatar from "./Avatar";
import "../css/absences.css";

export const reasons = [
    ["illness", "Illness"],
    ["studies", "Studies / exams"],
    ["family", "Family"],
    ["travel", "Travel"],
    ["other", "Other"],
];

/** The reason in the current language; "Other" shows the member's own words. */
export function reasonLabel(absence) {
    if (!absence.reason) return null;
    if (absence.reason === "other" && absence.reason_text)
        return absence.reason_text;
    return t(reasons.find(([code]) => code === absence.reason)?.[1] || "Other");
}

const dayLabel = (
    day,
    options = { weekday: "long", day: "numeric", month: "long" },
) =>
    new Intl.DateTimeFormat(localeTag(), {
        ...options,
        timeZone: "UTC",
    }).format(new Date(day + "T12:00:00Z"));

const statusLabels = {
    unexcused: "Unjustified",
    pending: "To review",
    excused: "Justified",
};

export function AbsenceStatus({ absence }) {
    return (
        <span className={"absence-status is-" + absence.status}>
            {t(statusLabels[absence.status])}
        </span>
    );
}

/** Reason chips plus the free text that "Other" requires. */
function ReasonPicker({ reason, setReason, text, setText }) {
    return (
        <fieldset className="reason-picker">
            <legend>{t("Reason")}</legend>
            <div className="reason-chips">
                {reasons.map(([code, label]) => (
                    <button
                        type="button"
                        key={code}
                        aria-pressed={reason === code}
                        onClick={() => setReason(code)}
                    >
                        {t(label)}
                    </button>
                ))}
            </div>
            {reason === "other" && (
                <label>
                    {t("Describe the reason")}
                    <input
                        value={text}
                        maxLength={300}
                        required
                        dir="auto"
                        onChange={(e) => setText(e.target.value)}
                    />
                </label>
            )}
        </fieldset>
    );
}

/** The meeting state for the selected day, with the open / close / reopen actions. */
export function MeetingBar({ api, date, meeting, onChange, today }) {
    const [busy, setBusy] = useState(false),
        [error, setError] = useState("");
    async function run(path) {
        setBusy(true);
        setError("");
        try {
            await api(path, {
                method: "POST",
                body: path === "admin/meetings" ? { day: date } : {},
            });
            await onChange();
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    const time = (value) =>
        new Date(value).toLocaleTimeString(localeTag(), {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "Africa/Casablanca",
        });
    let state;
    if (!meeting)
        state = (
            <>
                <CalendarClock size={20} aria-hidden="true" />
                <p>
                    <strong>{t("No meeting on this day")}</strong>
                    <small>
                        {t(
                            "Open the meeting to count the members who are absent.",
                        )}
                    </small>
                </p>
                {date <= today && (
                    <button
                        className="button primary small"
                        disabled={busy}
                        onClick={() => run("admin/meetings")}
                    >
                        <LockOpen size={15} />
                        {t("Open the meeting")}
                    </button>
                )}
            </>
        );
    else if (!meeting.closed_at)
        state = (
            <>
                <CalendarCheck2 size={20} aria-hidden="true" />
                <p>
                    <strong>{t("Meeting open")}</strong>
                    <small>
                        {t(
                            "Close it at the end: members who did not check in are marked absent.",
                        )}
                    </small>
                </p>
                <button
                    className="button primary small"
                    disabled={busy}
                    onClick={() => run(`admin/meetings/${meeting.id}/close`)}
                >
                    <Lock size={15} />
                    {t("Close the meeting")}
                </button>
            </>
        );
    else
        state = (
            <>
                <Lock size={20} aria-hidden="true" />
                <p>
                    <strong>{t("Meeting closed")}</strong>
                    <small>
                        {t("Closed at {time} by {name}", {
                            time: time(meeting.closed_at),
                            name: meeting.closer?.name || "—",
                        })}
                    </small>
                </p>
                <button
                    className="button secondary small"
                    disabled={busy}
                    onClick={() => run(`admin/meetings/${meeting.id}/reopen`)}
                >
                    <LockOpen size={15} />
                    {t("Reopen")}
                </button>
            </>
        );
    return (
        <div
            className={
                "meeting-bar " +
                (!meeting
                    ? "is-none"
                    : meeting.closed_at
                      ? "is-closed"
                      : "is-open")
            }
        >
            {state}
            {error && (
                <span className="meeting-error" role="alert">
                    {error}
                </span>
            )}
        </div>
    );
}

/**
 * Absent members for a day, grouped as unjustified then justified, or every absence
 * waiting for review (showDay) in date order.
 */
export function AbsenceList({ absences, review, showDay = false, empty }) {
    if (!absences.length)
        return (
            <div className="absence-empty">
                <CalendarCheck2 size={26} aria-hidden="true" />
                <p>{empty}</p>
            </div>
        );
    if (showDay) return <AbsenceRows {...{ absences, review, showDay }} />;
    const groups = [
        ["unexcused", t("Unjustified absences")],
        ["pending", t("To review")],
        ["excused", t("Justified absences")],
    ]
        .map(([status, title]) => [
            title,
            absences.filter((absence) => absence.status === status),
        ])
        .filter(([, rows]) => rows.length);
    return groups.map(([title, rows]) => (
        <section className="absence-group" key={title}>
            <h3>
                {title} <span>{rows.length}</span>
            </h3>
            <AbsenceRows absences={rows} review={review} />
        </section>
    ));
}

function AbsenceRows({ absences, review, showDay = false }) {
    return (
        <ul className="absence-list">
            {absences.map((absence) => (
                <li key={absence.id} className="absence-row">
                    <span className="absence-person with-avatar">
                        {absence.user && <Avatar user={absence.user} />}
                        <span>
                            <strong>{absence.user?.name}</strong>
                            <small>
                                {showDay
                                    ? dayLabel(absence.day)
                                    : absence.user?.phone ||
                                      absence.user?.email}
                            </small>
                        </span>
                    </span>
                    <span className="absence-detail">
                        <AbsenceStatus absence={absence} />
                        {reasonLabel(absence) && (
                            <span className="absence-reason" dir="auto">
                                {reasonLabel(absence)}
                            </span>
                        )}
                        {absence.member_note && (
                            <small dir="auto">
                                {t("Member")}: {absence.member_note}
                            </small>
                        )}
                        {absence.staff_note && (
                            <small dir="auto">
                                {t("Note")}: {absence.staff_note}
                                {absence.reviewer &&
                                    ` · ${absence.reviewer.name}`}
                            </small>
                        )}
                    </span>
                    <button
                        className="button secondary small"
                        onClick={() => review(absence)}
                    >
                        {absence.status === "pending"
                            ? t("Review")
                            : absence.status === "excused"
                              ? t("Edit")
                              : t("Justify")}
                    </button>
                </li>
            ))}
        </ul>
    );
}

/** Staff decision: justify with a reason and a note, or keep the absence unjustified. */
export function AbsenceReviewDialog({ api, Modal, absence, close, saved }) {
    const [reason, setReason] = useState(absence.reason || ""),
        [text, setText] = useState(absence.reason_text || ""),
        [note, setNote] = useState(absence.staff_note || ""),
        [busy, setBusy] = useState(false),
        [error, setError] = useState("");
    async function decide(status) {
        if (status === "excused" && !reason) {
            setError(t("Choose a reason to justify the absence."));
            return;
        }
        setBusy(true);
        setError("");
        try {
            await api("admin/absences/" + absence.id, {
                method: "PATCH",
                body: {
                    status,
                    reason: reason || null,
                    reason_text: reason === "other" ? text : null,
                    staff_note: note || null,
                },
            });
            saved(
                status === "excused"
                    ? t("Absence justified.")
                    : t("Absence kept as unjustified."),
            );
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <Modal
            title={absence.user?.name}
            subtitle={dayLabel(absence.day)}
            close={close}
        >
            <div className="absence-dialog">
                {absence.status === "pending" && (
                    <div className="absence-request">
                        <strong>{t("Reason given by the member")}</strong>
                        <p dir="auto">{reasonLabel(absence)}</p>
                        {absence.member_note && (
                            <p dir="auto" className="muted">
                                {absence.member_note}
                            </p>
                        )}
                    </div>
                )}
                <ReasonPicker {...{ reason, setReason, text, setText }} />
                <label>
                    {t("Staff note")}
                    <span className="muted">{t("(optional)")}</span>
                    <textarea
                        rows={3}
                        maxLength={1000}
                        value={note}
                        dir="auto"
                        placeholder={t("e.g. Medical certificate seen")}
                        onChange={(e) => setNote(e.target.value)}
                    />
                </label>
                {error && (
                    <p className="error" role="alert">
                        {error}
                    </p>
                )}
                <div className="modal-actions">
                    <button
                        className="button secondary"
                        disabled={busy}
                        onClick={() => decide("unexcused")}
                    >
                        <X size={16} />
                        {t("Unjustified")}
                    </button>
                    <button
                        className="button primary"
                        disabled={busy}
                        onClick={() => decide("excused")}
                    >
                        <Check size={16} />
                        {t("Justify the absence")}
                    </button>
                </div>
            </div>
        </Modal>
    );
}

/** Member form: justify a past absence (day fixed) or announce one for a coming day. */
function JustifyDialog({ api, Modal, absence, close, saved }) {
    const todayIso = new Date().toLocaleDateString("en-CA", {
        timeZone: "Africa/Casablanca",
    });
    const [day, setDay] = useState(absence?.day || todayIso),
        [reason, setReason] = useState(absence?.reason || ""),
        [text, setText] = useState(absence?.reason_text || ""),
        [note, setNote] = useState(absence?.member_note || ""),
        [busy, setBusy] = useState(false),
        [error, setError] = useState("");
    async function submit(e) {
        e.preventDefault();
        if (!reason) {
            setError(t("Choose a reason."));
            return;
        }
        setBusy(true);
        setError("");
        try {
            await api("absences", {
                method: "POST",
                body: {
                    day,
                    reason,
                    reason_text: reason === "other" ? text : null,
                    note: note || null,
                },
            });
            saved();
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <Modal
            title={absence ? t("Justify an absence") : t("Announce an absence")}
            subtitle={t("The staff will review your reason.")}
            close={close}
        >
            <form className="absence-dialog" onSubmit={submit}>
                {absence ? (
                    <p className="absence-day">{dayLabel(absence.day)}</p>
                ) : (
                    <label>
                        {t("Day")}
                        <input
                            type="date"
                            min={todayIso}
                            value={day}
                            required
                            onChange={(e) => setDay(e.target.value)}
                        />
                    </label>
                )}
                <ReasonPicker {...{ reason, setReason, text, setText }} />
                <label>
                    {t("Message to the staff")}
                    <span className="muted">{t("(optional)")}</span>
                    <textarea
                        rows={3}
                        maxLength={1000}
                        value={note}
                        dir="auto"
                        onChange={(e) => setNote(e.target.value)}
                    />
                </label>
                {error && (
                    <p className="error" role="alert">
                        {error}
                    </p>
                )}
                <div className="modal-actions">
                    <button
                        type="button"
                        className="button secondary"
                        onClick={close}
                    >
                        {t("Cancel")}
                    </button>
                    <button className="button primary" disabled={busy}>
                        {t("Send")}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

/** Profile section: attendance rate, absences and the justify / announce actions. */
export function MemberAbsences({ api, Modal, liveTick = 0, notify }) {
    const [data, setData] = useState(null),
        [dialog, setDialog] = useState(null);
    const load = () =>
        api("absences")
            .then(setData)
            .catch(() => {});
    useEffect(() => {
        load();
    }, [liveTick]);
    if (!data) return null;
    const rate = data.meetings
        ? Math.round((data.attended / data.meetings) * 100)
        : null;
    const todayIso = new Date().toLocaleDateString("en-CA", {
        timeZone: "Africa/Casablanca",
    });
    return (
        <section className="panel member-absences">
            <div className="panel-title">
                <h3>{t("My attendance")}</h3>
                <button
                    className="button secondary small"
                    onClick={() => setDialog({ absence: null })}
                >
                    <Plus size={15} />
                    {t("Announce an absence")}
                </button>
            </div>
            <dl className="attendance-summary">
                <div>
                    <dt>{t("Attendance rate")}</dt>
                    <dd>{rate === null ? "—" : rate + " %"}</dd>
                </div>
                <div>
                    <dt>{t("Meetings attended")}</dt>
                    <dd>
                        {data.attended} / {data.meetings}
                    </dd>
                </div>
                <div className={data.unexcused >= 3 ? "is-warning" : ""}>
                    <dt>{t("Unjustified absences")}</dt>
                    <dd>{data.unexcused}</dd>
                </div>
            </dl>
            {data.absences.length ? (
                <ul className="absence-list">
                    {data.absences.map((absence) => (
                        <li
                            key={absence.id}
                            className={"absence-row is-" + absence.status}
                        >
                            <span className="absence-person">
                                <strong>{dayLabel(absence.day)}</strong>
                                {absence.day >= todayIso &&
                                    absence.status === "pending" && (
                                        <small>
                                            {t("Announced in advance")}
                                        </small>
                                    )}
                            </span>
                            <span className="absence-detail">
                                <AbsenceStatus absence={absence} />
                                {reasonLabel(absence) && (
                                    <span className="absence-reason" dir="auto">
                                        {reasonLabel(absence)}
                                    </span>
                                )}
                                {absence.staff_note && (
                                    <small dir="auto">
                                        {t("Note")}: {absence.staff_note}
                                    </small>
                                )}
                            </span>
                            {absence.status === "unexcused" &&
                                !absence.reviewed_at && (
                                <button
                                    className="button primary small"
                                    onClick={() => setDialog({ absence })}
                                >
                                    <Send size={14} aria-hidden="true" />
                                    {t("Justify")}
                                </button>
                            )}
                            {absence.status === "pending" &&
                                absence.day >= todayIso && (
                                    <button
                                        className="button secondary small"
                                        onClick={async () => {
                                            await api(
                                                "absences/" + absence.id,
                                                {
                                                    method: "DELETE",
                                                },
                                            ).catch((e) => notify?.(e.message));
                                            load();
                                        }}
                                    >
                                        {t("Withdraw")}
                                    </button>
                                )}
                        </li>
                    ))}
                </ul>
            ) : (
                <div className="absence-empty">
                    <CalendarX2 size={26} aria-hidden="true" />
                    <p>{t("No absences recorded.")}</p>
                </div>
            )}
            {dialog && (
                <JustifyDialog
                    api={api}
                    Modal={Modal}
                    absence={dialog.absence}
                    close={() => setDialog(null)}
                    saved={() => {
                        setDialog(null);
                        notify?.(t("Sent. The staff will review it."));
                        load();
                    }}
                />
            )}
        </section>
    );
}

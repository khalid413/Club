import React, { useEffect, useState } from "react";
import {
    Star,
    MessageSquare,
    ShieldCheck,
    RotateCcw,
    Plus,
    History,
    IdCard,
    Mail,
    Phone,
    CalendarDays,
} from "lucide-react";
import Avatar from "./Avatar";
import "../css/members.css";
import { t, localeTag } from "./i18n";

function ErrorMessage({ error }) {
    return error ? (
        <div className="error" role="alert">
            {t(error)}
        </div>
    ) : null;
}
export function RemarkBadge({ member }) {
    const count = Number(member.remark_count || 0);
    return (
        <span
            className={`badge remark-level-${member.banned_at ? 3 : Math.min(count, 3)}`}
        >
            {member.banned_at ? t("Banned") : t("{count} remarks", { count })}
        </span>
    );
}
export function Norms({ api, norms, refresh }) {
    const blank = { title: "", points: 1, active: true };
    const [form, setForm] = useState(blank),
        [error, setError] = useState(""),
        [busy, setBusy] = useState(false);
    async function save(event) {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
            await api(form.id ? `admin/norms/${form.id}` : "admin/norms", {
                method: form.id ? "PATCH" : "POST",
                body: {
                    ...form,
                    points: Number(form.points),
                    active: Boolean(form.active),
                },
            });
            setForm(blank);
            await refresh();
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <div className="community-grid">
            <section className="panel community-card">
                <h2>{t(form.id ? "Edit norm" : "Create norm")}</h2>
                <p className="muted">
                    {t(
                        "Each norm is worth 1 to 10 points. Previous awards keep their original value.",
                    )}
                </p>
                <form onSubmit={save} className="community-form">
                    <ErrorMessage error={error} />
                    <label>
                        {t("Norm title")}
                        <input
                            required
                            maxLength={150}
                            value={form.title}
                            onChange={(e) =>
                                setForm({ ...form, title: e.target.value })
                            }
                        />
                    </label>
                    <label>
                        {t("Points")}
                        <input
                            type="number"
                            required
                            min="1"
                            max="10"
                            value={form.points}
                            onChange={(e) =>
                                setForm({ ...form, points: e.target.value })
                            }
                        />
                    </label>
                    <label className="check-option">
                        <input
                            type="checkbox"
                            checked={Boolean(form.active)}
                            onChange={(e) =>
                                setForm({ ...form, active: e.target.checked })
                            }
                        />
                        {t("Active")}
                    </label>
                    <div className="community-actions">
                        <button disabled={busy} className="button primary">
                            <Plus size={16} />
                            {t("Save norm")}
                        </button>
                        {form.id && (
                            <button
                                type="button"
                                className="button secondary"
                                onClick={() => setForm(blank)}
                            >
                                {t("Cancel")}
                            </button>
                        )}
                    </div>
                </form>
            </section>
            <section className="panel community-card">
                <h2>{t("Norms")}</h2>
                <div className="community-list">
                    {norms.length ? (
                        norms.map((norm) => (
                            <div className="community-list-row" key={norm.id}>
                                <div>
                                    <strong>{norm.title}</strong>
                                    <small>
                                        {t(norm.active ? "Active" : "Inactive")}
                                    </small>
                                </div>
                                <span className="score-pill">
                                    +{norm.points}
                                </span>
                                <button
                                    className="button secondary small"
                                    onClick={() => {
                                        setForm(norm);
                                        setError("");
                                    }}
                                >
                                    {t("Edit")}
                                </button>
                            </div>
                        ))
                    ) : (
                        <p className="muted">
                            {t(
                                "Create your first norm to start awarding stars.",
                            )}
                        </p>
                    )}
                </div>
            </section>
        </div>
    );
}
export function AwardDialog({ api, Modal, member, day, norms, saved, close }) {
    const [selected, setSelected] = useState([]),
        [error, setError] = useState(""),
        [busy, setBusy] = useState(false);
    const active = norms.filter((n) => n.active),
        points = active
            .filter((n) => selected.includes(n.id))
            .reduce((sum, n) => sum + Number(n.points), 0);
    return (
        <Modal
            title={t("Award a star")}
            subtitle={`${member.name} · ${day}`}
            close={close}
        >
            <form
                className="community-form community-card"
                onSubmit={async (e) => {
                    e.preventDefault();
                    if (busy) return;
                    setBusy(true);
                    setError("");
                    try {
                        await api(`admin/users/${member.id}/awards`, {
                            method: "POST",
                            body: { day, norm_ids: selected },
                        });
                        saved(t("Star awarded."));
                    } catch (e) {
                        setError(e.message);
                    } finally {
                        setBusy(false);
                    }
                }}
            >
                <ErrorMessage error={error} />
                <p>
                    {t(
                        "Choose the norms earned. You can award several stars on the same day.",
                    )}
                </p>
                {active.length ? (
                    active.map((norm) => (
                        <label className="norm-option" key={norm.id}>
                            <input
                                type="checkbox"
                                checked={selected.includes(norm.id)}
                                onChange={(e) =>
                                    setSelected(
                                        e.target.checked
                                            ? [...selected, norm.id]
                                            : selected.filter(
                                                  (id) => id !== norm.id,
                                              ),
                                    )
                                }
                            />
                            <span>{norm.title}</span>
                            <strong>+{norm.points}</strong>
                        </label>
                    ))
                ) : (
                    <p className="muted">
                        {t(
                            "Ask an administrator to create active norms first.",
                        )}
                    </p>
                )}
                <div className="award-total">
                    <Star size={24} />
                    <strong>
                        {t("One star · {points} points", { points })}
                    </strong>
                </div>
                <button
                    className="button primary"
                    disabled={busy || !selected.length}
                >
                    {t("Award a star")}
                </button>
            </form>
        </Modal>
    );
}
export function RemarkDialog({ api, Modal, member, day, saved, close }) {
    const [body, setBody] = useState(""),
        [error, setError] = useState(""),
        [busy, setBusy] = useState(false);
    return (
        <Modal
            title={t("Add a remark")}
            subtitle={`${member.name} · ${day}`}
            close={close}
        >
            <form
                className="community-card community-form"
                onSubmit={async (e) => {
                    e.preventDefault();
                    if (busy) return;
                    setBusy(true);
                    setError("");
                    try {
                        const result = await api(
                            `admin/users/${member.id}/remarks`,
                            { method: "POST", body: { day, body } },
                        );
                        saved(
                            t(
                                result.banned
                                    ? "Third remark recorded. This member is now banned."
                                    : "Remark recorded.",
                            ),
                        );
                    } catch (e) {
                        setError(e.message);
                    } finally {
                        setBusy(false);
                    }
                }}
            >
                <ErrorMessage error={error} />
                <RemarkBadge member={member} />
                <p>
                    {t(
                        "The third active remark automatically bans this member from attendance.",
                    )}
                </p>
                <label>
                    {t("Describe the incident")}
                    <textarea
                        required
                        maxLength={3000}
                        rows={5}
                        value={body}
                        onChange={(e) => setBody(e.target.value)}
                    />
                </label>
                <button className="button destructive" disabled={busy}>
                    {t("Save remark")}
                </button>
            </form>
        </Modal>
    );
}
export function HistoryDialog({ api, Modal, member, close }) {
    const [data, setData] = useState(null),
        [error, setError] = useState("");
    useEffect(() => {
        let live = true;
        api(`members/${member.id}/history`)
            .then((data) => {
                if (live) setData(data);
            })
            .catch((e) => {
                if (live) setError(e.message);
            });
        return () => {
            live = false;
        };
    }, [member.id]);
    return (
        <Modal
            title={t("Member history")}
            subtitle={member.name}
            close={close}
            wide
        >
            <div className="community-card">
                <ErrorMessage error={error} />
                {!data && !error && <p role="status">{t("Loading…")}</p>}
                {data && (
                    <>
                        <div className="award-total">
                            <Star />
                            <strong>
                                {t("{stars} stars · {points} points", {
                                    stars: data.awards.length,
                                    points: data.awards.reduce(
                                        (sum, a) => sum + Number(a.points),
                                        0,
                                    ),
                                })}
                            </strong>
                        </div>
                        <h3>{t("Stars")}</h3>
                        <div className="community-list">
                            {data.awards.length ? (
                                data.awards.map((award) => (
                                    <article
                                        key={award.id}
                                        className="history-entry"
                                    >
                                        <strong className="day-stars">
                                            <Star
                                                size={14}
                                                aria-hidden="true"
                                            />
                                            +{award.points} · {award.day}
                                        </strong>
                                        <small>
                                            {award.author} ·{" "}
                                            {new Date(
                                                award.created_at.replace(
                                                    " ",
                                                    "T",
                                                ),
                                            ).toLocaleString(localeTag())}
                                        </small>
                                        <ul>
                                            {award.items.map((item) => (
                                                <li key={item.id}>
                                                    {item.title}{" "}
                                                    <strong>
                                                        +{item.points}
                                                    </strong>
                                                </li>
                                            ))}
                                        </ul>
                                    </article>
                                ))
                            ) : (
                                <p className="muted">{t("No stars yet.")}</p>
                            )}
                        </div>
                        <h3>{t("Remarks")}</h3>
                        <div className="community-list">
                            {data.remarks.length ? (
                                data.remarks.map((remark) => (
                                    <article
                                        key={remark.id}
                                        className="history-entry"
                                    >
                                        <strong>
                                            {remark.day} · {remark.author}
                                        </strong>
                                        <p className="preserve-lines">
                                            {remark.body}
                                        </p>
                                        <small>
                                            {remark.archived_at
                                                ? `${t("Archived after reactivation")} · ${remark.archived_by_name} · ${remark.archived_at}`
                                                : t("Active remark")}
                                        </small>
                                    </article>
                                ))
                            ) : (
                                <p className="muted">{t("No remarks.")}</p>
                            )}
                        </div>
                    </>
                )}
            </div>
        </Modal>
    );
}
export function Leaderboard({
    members,
    admin,
    history,
    profile,
    reactivate,
    busy,
}) {
    const [jail, setJail] = useState(false),
        [query, setQuery] = useState("");
    const all = members.filter(
        (m) =>
            m.role === "member" &&
            !["pending", "suspended"].includes(m.status),
    );
    const rows = all
        .filter(
            (m) =>
                Boolean(m.banned_at) === jail &&
                `${m.name} ${m.email}`
                    .toLowerCase()
                    .includes(query.toLowerCase()),
        )
        .sort((a, b) => Number(b.score) - Number(a.score));
    return (
        <section className="panel">
            <div className="attendance-top">
                <div>
                    <h2>{t(jail ? "Jail" : "Leaderboard")}</h2>
                    <p>
                        {t(
                            jail
                                ? "Reactivate members and reset their active remarks. History is preserved."
                                : "Members ranked by the points they have earned.",
                        )}
                    </p>
                </div>
                <div className="community-actions">
                    <button
                        className={`button ${!jail ? "primary" : "secondary"}`}
                        onClick={() => setJail(false)}
                    >
                        {t("Leaderboard")}
                    </button>
                    <button
                        className={`button ${jail ? "primary" : "secondary"}`}
                        onClick={() => setJail(true)}
                    >
                        {t("Jail")} ({all.filter((m) => m.banned_at).length})
                    </button>
                </div>
            </div>
            <div className="table-tools">
                <input
                    aria-label={t("Search members")}
                    placeholder={t("Search members…")}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                />
            </div>
            <div className="table-scroll">
                <table className="ranking-table">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>{t("MEMBER")}</th>
                            <th>{t("Points")}</th>
                            <th>{t("Stars")}</th>
                            <th>{t("Remarks")}</th>
                            <th>{t("Actions")}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((m, index) => (
                            <tr key={m.id}>
                                <td>{index + 1}</td>
                                <td>
                                    <button
                                        className="person-link"
                                        onClick={() => profile(m)}
                                    >
                                        <Avatar user={m} />
                                        <span>
                                            <strong>{m.name}</strong>
                                            <small className="block muted">
                                                {m.email}
                                            </small>
                                        </span>
                                    </button>
                                </td>
                                <td>
                                    <strong className="score-pill">
                                        {m.score}
                                    </strong>
                                </td>
                                <td>
                                    <span className="day-stars">
                                        <Star size={14} aria-hidden="true" />
                                        {m.stars}
                                    </span>
                                </td>
                                <td>
                                    <RemarkBadge member={m} />
                                </td>
                                <td>
                                    <div className="community-actions">
                                        <button
                                            className="button secondary small"
                                            onClick={() => profile(m)}
                                        >
                                            <IdCard size={15} />
                                            {t("Profile")}
                                        </button>
                                        <button
                                            className="button secondary small"
                                            onClick={() => history(m)}
                                        >
                                            <History size={15} />
                                            {t("History")}
                                        </button>
                                        {jail && admin && (
                                            <button
                                                className="button primary small"
                                                disabled={busy}
                                                onClick={() => reactivate(m)}
                                            >
                                                <RotateCcw size={15} />
                                                {t("Reactivate")}
                                            </button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {!rows.length && (
                <p className="community-card muted">
                    {t(jail ? "No banned members." : "No matching members")}
                </p>
            )}
        </section>
    );
}
const roleFilters = [
    ["all", "All roles"],
    ["member", "Members"],
    ["staff", "Staff"],
    ["admin", "Administrators"],
    ["super_admin", "Super administrators"],
    ["suspended", "Suspended"],
];
export function UsersPage({ members, changeRole, edit, busy, viewer }) {
    const [query, setQuery] = useState(""),
        [role, setRole] = useState("all");
    const inList = (m, key) =>
        key === "suspended"
            ? m.status === "suspended"
            : m.status !== "suspended" && (key === "all" || m.role === key);
    const count = (key) => members.filter((m) => inList(m, key)).length;
    return (
        <section className="panel">
            <div className="attendance-top">
                <div>
                    <h2>{t("Users")}</h2>
                    <p>{t("Manage member, staff and administrator access.")}</p>
                </div>
            </div>
            <div className="table-tools users-tools">
                <input
                    aria-label={t("Search users")}
                    placeholder={t("Search users")}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                />
                <div
                    className="role-filter"
                    role="group"
                    aria-label={t("Filter by role")}
                >
                    {roleFilters.map(([key, label]) => (
                        <button
                            key={key}
                            aria-pressed={role === key}
                            onClick={() => setRole(key)}
                        >
                            {t(label)}
                            <span>{count(key)}</span>
                        </button>
                    ))}
                </div>
            </div>
            <div className="table-scroll">
                <table className="users-table">
                    <thead>
                        <tr>
                            <th>{t("Full name")}</th>
                            <th>{t("Role")}</th>
                            <th>{t("STATUS")}</th>
                            <th>{t("Actions")}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {members
                            .filter(
                                (m) =>
                                    inList(m, role) &&
                                    `${m.name} ${m.email}`
                                        .toLowerCase()
                                        .includes(query.toLowerCase()),
                            )
                            .map((m) => (
                                <tr key={m.id}>
                                    <td>
                                        <span className="person-cell">
                                            <Avatar user={m} />
                                            <span>
                                                <strong>{m.name}</strong>
                                                <small className="block muted">
                                                    {m.email}
                                                </small>
                                            </span>
                                        </span>
                                    </td>
                                    <td>
                                        <span
                                            className={"badge role-" + m.role}
                                        >
                                            <ShieldCheck size={13} />
                                            {t(m.role)}
                                        </span>
                                    </td>
                                    <td>
                                        {m.banned_at ? (
                                            <RemarkBadge member={m} />
                                        ) : (
                                            t(m.status)
                                        )}
                                    </td>
                                    <td>
                                        <div className="community-actions">
                                            {[
                                                "member",
                                                "staff",
                                                "admin",
                                                "super_admin",
                                            ]
                                                .filter(
                                                    (role) =>
                                                        role !== m.role &&
                                                        (viewer ===
                                                            "super_admin" ||
                                                            m.role !==
                                                                "super_admin"),
                                                )
                                                .map((role) => (
                                                    <button
                                                        key={role}
                                                        className="button secondary small"
                                                        disabled={
                                                            busy ||
                                                            m.status !==
                                                                "active" ||
                                                            Boolean(m.banned_at)
                                                        }
                                                        onClick={() =>
                                                            changeRole(m, role)
                                                        }
                                                    >
                                                        {t("Make {role}", {
                                                            role: t(role),
                                                        })}
                                                    </button>
                                                ))}
                                            {m.role !== "super_admin" &&
                                                (m.role !== "admin" ||
                                                    viewer === "super_admin") &&
                                                !m.banned_at && (
                                                    <button
                                                        className="button secondary small"
                                                        onClick={() => edit(m)}
                                                    >
                                                        {t("Manage")}
                                                    </button>
                                                )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
const eventLabel = (event) =>
    (event.starts_at
        ? new Date(event.starts_at).toLocaleDateString(localeTag(), {
              day: "numeric",
              month: "short",
          }) + " · "
        : "") + event.title;

/** One field that is both the search box and the list: type to filter, tap to choose. */
function EventPicker({ events, value, onChange }) {
    const [query, setQuery] = useState(""),
        [open, setOpen] = useState(false);
    const selected = events.find((event) => String(event.id) === String(value));
    const needle = query.trim().toLowerCase();
    const shown = events.filter((event) =>
        eventLabel(event).toLowerCase().includes(needle),
    );
    const general = t("The club in general");
    const choose = (id) => {
        onChange(id);
        setQuery("");
        setOpen(false);
    };
    return (
        <div className="event-picker">
            <label htmlFor="feedback-event">{t("About")}</label>
            <input
                id="feedback-event"
                role="combobox"
                aria-expanded={open}
                aria-controls="feedback-event-list"
                aria-autocomplete="list"
                autoComplete="off"
                value={open ? query : selected ? eventLabel(selected) : general}
                placeholder={selected ? eventLabel(selected) : general}
                onFocus={() => setOpen(true)}
                onBlur={() => setOpen(false)}
                onChange={(e) => {
                    setQuery(e.target.value);
                    setOpen(true);
                }}
                onKeyDown={(e) => {
                    if (e.key === "Escape") setOpen(false);
                }}
            />
            {open && (
                <ul id="feedback-event-list" role="listbox">
                    {(!needle || general.toLowerCase().includes(needle)) && (
                        <li
                            role="option"
                            aria-selected={!value}
                            onMouseDown={(e) => {
                                e.preventDefault();
                                choose("");
                            }}
                        >
                            {general}
                        </li>
                    )}
                    {shown.map((event) => (
                        <li
                            key={event.id}
                            role="option"
                            aria-selected={String(event.id) === String(value)}
                            onMouseDown={(e) => {
                                e.preventDefault();
                                choose(String(event.id));
                            }}
                        >
                            {eventLabel(event)}
                        </li>
                    ))}
                    {!shown.length && needle && (
                        <li className="is-empty">{t("No matching events")}</li>
                    )}
                </ul>
            )}
        </div>
    );
}
export function Complaints({ api, admin, events, liveTick = 0 }) {
    const [rows, setRows] = useState([]),
        [error, setError] = useState(""),
        [busy, setBusy] = useState(false),
        [loaded, setLoaded] = useState(false);
    const [form, setForm] = useState({ subject: "", body: "", event_id: "" }),
        [responses, setResponses] = useState({});
    /* Events stay listed for 48 hours after they start, newest first; events without a date stay too. */
    const recentEvents = events
        .filter(
            (event) =>
                !event.starts_at ||
                Date.now() - new Date(event.starts_at).getTime() < 48 * 36e5 ||
                String(event.id) === String(form.event_id),
        )
        .sort(
            (a, b) =>
                (b.starts_at ? new Date(b.starts_at) : Infinity) -
                (a.starts_at ? new Date(a.starts_at) : Infinity),
        );
    async function load() {
        const data = await api("complaints");
        setRows(data);
        setLoaded(true);
    }
    useEffect(() => {
        load().catch((e) => setError(e.message));
    }, []);
    useEffect(() => {
        // Live refresh: pick up new feedback and replies quietly.
        if (liveTick > 0) load().catch(() => {});
    }, [liveTick]);
    async function submit(e) {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setError("");
        try {
            await api("complaints", {
                method: "POST",
                body: { ...form, event_id: form.event_id || null },
            });
            setForm({ subject: "", body: "", event_id: "" });
            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <div className={admin ? "" : "community-grid"}>
            <ErrorMessage error={error} />
            {!admin && (
                <section className="panel community-card">
                    <h2>{t("Send feedback")}</h2>
                    <form className="community-form" onSubmit={submit}>
                        <EventPicker
                            events={recentEvents}
                            value={form.event_id}
                            onChange={(id) =>
                                setForm({ ...form, event_id: id })
                            }
                        />
                        <label>
                            {t("Subject")}
                            <input
                                required
                                maxLength={150}
                                value={form.subject}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        subject: e.target.value,
                                    })
                                }
                            />
                        </label>
                        <label>
                            {t("Your feedback")}
                            <textarea
                                required
                                maxLength={5000}
                                rows={6}
                                value={form.body}
                                onChange={(e) =>
                                    setForm({ ...form, body: e.target.value })
                                }
                            />
                        </label>
                        <button className="button primary" disabled={busy}>
                            <MessageSquare size={16} />
                            {t("Send feedback")}
                        </button>
                    </form>
                </section>
            )}
            <section className="panel community-card">
                <h2>{t(admin ? "Member feedback" : "My feedback")}</h2>
                <div className="community-list">
                    {!loaded && !error && <p>{t("Loading…")}</p>}
                    {loaded && !rows.length && (
                        <p className="muted">{t("No feedback yet.")}</p>
                    )}
                    {rows.map((row) => (
                        <article key={row.id} className="history-entry">
                            <div className="community-actions">
                                <strong>{row.subject}</strong>
                                <span className="badge">{t(row.status)}</span>
                            </div>
                            <small>
                                {row.member_name} ·{" "}
                                {row.event_title || t("The club in general")} ·{" "}
                                {row.created_at}
                            </small>
                            <p className="preserve-lines">{row.body}</p>
                            {row.reply && (
                                <blockquote className="feedback-reply">
                                    <strong>{t("Administrator reply")}</strong>
                                    <p className="preserve-lines">
                                        {row.reply}
                                    </p>
                                </blockquote>
                            )}
                            {admin && (
                                <form
                                    className="community-form"
                                    onSubmit={async (e) => {
                                        e.preventDefault();
                                        if (busy) return;
                                        setBusy(true);
                                        setError("");
                                        try {
                                            await api(
                                                `admin/complaints/${row.id}`,
                                                {
                                                    method: "PATCH",
                                                    body: responses[row.id] || {
                                                        reply: row.reply || "",
                                                        status: row.status,
                                                    },
                                                },
                                            );
                                            await load();
                                        } catch (e) {
                                            setError(e.message);
                                        } finally {
                                            setBusy(false);
                                        }
                                    }}
                                >
                                    <label>
                                        {t("Reply")}
                                        <textarea
                                            required
                                            rows={3}
                                            maxLength={5000}
                                            value={
                                                responses[row.id]?.reply ??
                                                row.reply ??
                                                ""
                                            }
                                            onChange={(e) =>
                                                setResponses({
                                                    ...responses,
                                                    [row.id]: {
                                                        status: row.status,
                                                        ...responses[row.id],
                                                        reply: e.target.value,
                                                    },
                                                })
                                            }
                                        />
                                    </label>
                                    <label>
                                        {t("Status")}
                                        <select
                                            aria-label={t("Status")}
                                            value={
                                                responses[row.id]?.status ??
                                                row.status
                                            }
                                            onChange={(e) =>
                                                setResponses({
                                                    ...responses,
                                                    [row.id]: {
                                                        reply: row.reply || "",
                                                        ...responses[row.id],
                                                        status: e.target.value,
                                                    },
                                                })
                                            }
                                        >
                                            <option value="open">
                                                {t("open")}
                                            </option>
                                            <option value="resolved">
                                                {t("resolved")}
                                            </option>
                                        </select>
                                    </label>
                                    <button
                                        className="button primary small"
                                        disabled={busy}
                                    >
                                        {t("Save reply")}
                                    </button>
                                </form>
                            )}
                        </article>
                    ))}
                </div>
            </section>
        </div>
    );
}

/** A member's card: photo, contact details, standing and attendance. */
export function MemberCard({ api, Modal, member, close, showHistory }) {
    const [attendance, setAttendance] = useState(null);
    useEffect(() => {
        api(`members/${member.id}/history`)
            .then((data) => setAttendance(data.attendance))
            .catch(() => setAttendance(false));
    }, [member.id]);
    const rate =
        attendance && attendance.meetings
            ? Math.round((attendance.attended / attendance.meetings) * 100) +
              " %"
            : "—";
    const since = new Date(member.created_at).toLocaleDateString(localeTag(), {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
    const status = member.banned_at
        ? ["is-banned", t("Banned")]
        : member.status === "active"
          ? ["is-active", t("Active member")]
          : ["is-other", t(member.status)];
    return (
        <Modal title={t("Member profile")} close={close}>
            <div className="member-card">
                <div className="member-card-photo">
                    <Avatar user={member} large />
                </div>
                <div className="member-card-main">
                    <h2 dir="auto">{member.name}</h2>
                    <div className="member-card-tags">
                        <span className={"badge role-" + member.role}>
                            {t(member.role)}
                        </span>
                        <span className={"member-status " + status[0]}>
                            {status[1]}
                        </span>
                    </div>
                    <ul className="member-card-contact">
                        <li>
                            <Mail size={16} aria-hidden="true" />
                            <a href={"mailto:" + member.email} dir="ltr">
                                {member.email}
                            </a>
                        </li>
                        {member.phone && (
                            <li>
                                <Phone size={16} aria-hidden="true" />
                                <a
                                    href={
                                        "tel:" +
                                        member.phone.replace(/[^+0-9]/g, "")
                                    }
                                    dir="ltr"
                                >
                                    {member.phone}
                                </a>
                            </li>
                        )}
                        <li>
                            <CalendarDays size={16} aria-hidden="true" />
                            {t("Member since")} {since}
                        </li>
                    </ul>
                </div>
            </div>
            <dl className="member-card-stats">
                <div>
                    <dt>{t("Points")}</dt>
                    <dd>{member.score ?? 0}</dd>
                </div>
                <div>
                    <dt>{t("Stars")}</dt>
                    <dd>{member.stars ?? 0}</dd>
                </div>
                <div>
                    <dt>{t("Attendance rate")}</dt>
                    <dd>{attendance === null ? "…" : rate}</dd>
                </div>
                <div
                    className={
                        attendance && attendance.unexcused >= 3
                            ? "is-warning"
                            : ""
                    }
                >
                    <dt>{t("Unjustified absences")}</dt>
                    <dd>
                        {attendance === null
                            ? "…"
                            : (attendance?.unexcused ?? "—")}
                    </dd>
                </div>
                <div className={member.remark_count > 0 ? "is-warning" : ""}>
                    <dt>{t("Remarks")}</dt>
                    <dd>{member.remark_count ?? 0} / 3</dd>
                </div>
            </dl>
            <div className="modal-actions">
                <button className="button secondary" onClick={close}>
                    {t("Close")}
                </button>
                <button
                    className="button primary"
                    onClick={() => showHistory(member)}
                >
                    <History size={16} />
                    {t("History")}
                </button>
            </div>
        </Modal>
    );
}

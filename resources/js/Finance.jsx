import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    ChevronLeft,
    ChevronRight,
    Edit3,
    History,
    Plus,
    Trash2,
} from "lucide-react";
import { t, localeTag } from "./i18n";
import Avatar from "./Avatar";
import "../css/finance.css";

const todayIso = () =>
    new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Casablanca" });

/** An amount in dirhams, e.g. "1 250,50 DH". */
export const dh = (amount) =>
    new Intl.NumberFormat(localeTag(), {
        maximumFractionDigits: 2,
    }).format(amount || 0) +
    " " +
    t("DH");

const dayLabel = (day) =>
    day
        ? new Intl.DateTimeFormat(localeTag(), {
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "UTC",
          }).format(new Date(day + "T12:00:00Z"))
        : "";

const percent = (part, whole) =>
    whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0;

function ErrorMessage({ error }) {
    return error ? (
        <p className="error" role="alert">
            {t(error)}
        </p>
    ) : null;
}

/**
 * A ring showing where the club's money went: one coloured slice per expense and
 * the money that is left. The centre shows what is left of the total received.
 */
export function SpendingRing({ total, expenses, remaining }) {
    const radius = 70,
        circumference = 2 * Math.PI * radius;
    let offset = 0;
    const slices = [
        ...expenses.map((expense) => ({
            key: expense.id,
            color: expense.color,
            value: expense.amount,
            label: expense.title,
        })),
        {
            key: "left",
            color: "var(--finance-left)",
            value: remaining,
            label: t("Money left"),
        },
    ].filter((slice) => slice.value > 0);
    return (
        <figure className="spending-ring">
            <svg
                viewBox="0 0 200 200"
                role="img"
                aria-label={t("Where the club's money went")}
            >
                <circle
                    className="ring-track"
                    cx="100"
                    cy="100"
                    r={radius}
                    fill="none"
                    strokeWidth="26"
                />
                {total > 0 &&
                    slices.map((slice) => {
                        const length = (slice.value / total) * circumference;
                        const arc = (
                            <circle
                                key={slice.key}
                                cx="100"
                                cy="100"
                                r={radius}
                                fill="none"
                                stroke={slice.color}
                                strokeWidth="26"
                                strokeDasharray={`${length} ${circumference - length}`}
                                strokeDashoffset={-offset}
                                transform="rotate(-90 100 100)"
                            >
                                <title>
                                    {slice.label}: {dh(slice.value)} (
                                    {percent(slice.value, total)}%)
                                </title>
                            </circle>
                        );
                        offset += length;
                        return arc;
                    })}
            </svg>
            <figcaption>
                <small>{t("Money left")}</small>
                <strong>{dh(remaining)}</strong>
                <span>{t("of {total}", { total: dh(total) })}</span>
            </figcaption>
        </figure>
    );
}

function PaymentDialog({ api, Modal, member, payment, close, saved }) {
    const [form, setForm] = useState({
            amount: payment?.amount ?? "",
            paid_on: payment?.paid_on ?? todayIso(),
            note: payment?.note ?? "",
        }),
        [busy, setBusy] = useState(false),
        [error, setError] = useState("");
    async function submit(event) {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
            await api(
                payment
                    ? `admin/finance/payments/${payment.id}`
                    : `admin/finance/members/${member.id}/payments`,
                {
                    method: payment ? "PATCH" : "POST",
                    body: {
                        amount: Number(form.amount),
                        paid_on: form.paid_on,
                        note: form.note || null,
                    },
                },
            );
            saved();
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <Modal
            title={payment ? t("Edit a payment") : t("Add a payment")}
            subtitle={member.name}
            close={close}
        >
            <form className="finance-form" onSubmit={submit}>
                <label>
                    {t("Amount (DH)")}
                    <input
                        type="number"
                        required
                        min="0.01"
                        step="0.01"
                        max="1000000"
                        inputMode="decimal"
                        autoFocus
                        value={form.amount}
                        onChange={(e) =>
                            setForm({ ...form, amount: e.target.value })
                        }
                    />
                </label>
                <label>
                    {t("Date")}
                    <input
                        type="date"
                        required
                        max={todayIso()}
                        value={form.paid_on}
                        onChange={(e) =>
                            setForm({ ...form, paid_on: e.target.value })
                        }
                    />
                </label>
                <label>
                    {t("Note")} <span className="muted">{t("(optional)")}</span>
                    <input
                        maxLength={200}
                        dir="auto"
                        value={form.note}
                        onChange={(e) =>
                            setForm({ ...form, note: e.target.value })
                        }
                    />
                </label>
                <ErrorMessage error={error} />
                <div className="modal-actions">
                    <button
                        type="button"
                        className="button secondary"
                        onClick={close}
                    >
                        {t("Cancel")}
                    </button>
                    <button className="button primary" disabled={busy}>
                        {t("Save")}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

function PaymentHistory({ api, Modal, member, close, changed, edit }) {
    const [payments, setPayments] = useState(null),
        [error, setError] = useState("");
    const load = useCallback(
        () =>
            api(`admin/finance/members/${member.id}/payments`)
                .then(setPayments)
                .catch((e) => setError(e.message)),
        [api, member.id],
    );
    useEffect(() => {
        load();
    }, [load]);
    async function remove(payment) {
        if (!window.confirm(t("Delete this payment?"))) return;
        setError("");
        try {
            await api(`admin/finance/payments/${payment.id}`, {
                method: "DELETE",
            });
            await load();
            changed();
        } catch (e) {
            setError(e.message);
        }
    }
    return (
        <Modal title={t("Payments")} subtitle={member.name} close={close} wide>
            <ErrorMessage error={error} />
            {payments === null && !error && (
                <p className="muted">{t("Loading…")}</p>
            )}
            {payments?.length === 0 && (
                <p className="muted">{t("No payment recorded yet.")}</p>
            )}
            {payments?.length > 0 && (
                <ul className="payment-list">
                    {payments.map((payment) => (
                        <li key={payment.id}>
                            <span>
                                <strong>{dh(payment.amount)}</strong>
                                <small className="block muted">
                                    {dayLabel(payment.paid_on)}
                                    {payment.note ? ` · ${payment.note}` : ""}
                                </small>
                            </span>
                            <span className="community-actions">
                                <button
                                    className="icon-button"
                                    aria-label={t("Edit")}
                                    onClick={() => edit(payment)}
                                >
                                    <Edit3 size={16} />
                                </button>
                                <button
                                    className="icon-button danger"
                                    aria-label={t("Delete")}
                                    onClick={() => remove(payment)}
                                >
                                    <Trash2 size={16} />
                                </button>
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </Modal>
    );
}

function ExpenseDialog({ api, Modal, expense, close, saved }) {
    const [form, setForm] = useState({
            title: expense?.title ?? "",
            amount: expense?.amount ?? "",
            spent_on: expense?.spent_on ?? todayIso(),
            note: expense?.note ?? "",
        }),
        [busy, setBusy] = useState(false),
        [error, setError] = useState("");
    async function submit(event) {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
            await api(
                expense
                    ? `admin/finance/expenses/${expense.id}`
                    : "admin/finance/expenses",
                {
                    method: expense ? "PATCH" : "POST",
                    body: {
                        title: form.title,
                        amount: Number(form.amount),
                        spent_on: form.spent_on,
                        note: form.note || null,
                    },
                },
            );
            saved();
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <Modal
            title={expense ? t("Edit an expense") : t("Add an expense")}
            subtitle={t("It takes its own colour in the chart.")}
            close={close}
        >
            <form className="finance-form" onSubmit={submit}>
                <label>
                    {t("What was it for?")}
                    <input
                        required
                        maxLength={150}
                        dir="auto"
                        autoFocus
                        value={form.title}
                        onChange={(e) =>
                            setForm({ ...form, title: e.target.value })
                        }
                    />
                </label>
                <label>
                    {t("Amount (DH)")}
                    <input
                        type="number"
                        required
                        min="0.01"
                        step="0.01"
                        max="1000000"
                        inputMode="decimal"
                        value={form.amount}
                        onChange={(e) =>
                            setForm({ ...form, amount: e.target.value })
                        }
                    />
                </label>
                <label>
                    {t("Date")}
                    <input
                        type="date"
                        required
                        max={todayIso()}
                        value={form.spent_on}
                        onChange={(e) =>
                            setForm({ ...form, spent_on: e.target.value })
                        }
                    />
                </label>
                <label>
                    {t("Note")} <span className="muted">{t("(optional)")}</span>
                    <textarea
                        rows={3}
                        maxLength={1000}
                        dir="auto"
                        value={form.note}
                        onChange={(e) =>
                            setForm({ ...form, note: e.target.value })
                        }
                    />
                </label>
                <ErrorMessage error={error} />
                <div className="modal-actions">
                    <button
                        type="button"
                        className="button secondary"
                        onClick={close}
                    >
                        {t("Cancel")}
                    </button>
                    <button className="button primary" disabled={busy}>
                        {t("Save")}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

const roleOrder = ["all", "member", "staff", "admin", "super_admin"];
const roleLabels = {
    all: "All roles",
    member: "Members",
    staff: "Staff",
    admin: "Administrators",
    super_admin: "Super administrators",
};

function Subscriptions({ data, api, Modal, reload }) {
    const [query, setQuery] = useState(""),
        [role, setRole] = useState("all"),
        [dialog, setDialog] = useState(null);
    const people = data.people;
    const shown = useMemo(
        () =>
            people.filter(
                (person) =>
                    (role === "all" || person.role === role) &&
                    `${person.name} ${person.email}`
                        .toLowerCase()
                        .includes(query.toLowerCase()),
            ),
        [people, role, query],
    );
    const count = (key) =>
        key === "all"
            ? people.length
            : people.filter((person) => person.role === key).length;
    const done = () => {
        setDialog(null);
        reload();
    };
    /* After a correction the list of payments is shown again, freshly loaded. */
    const backToHistory = () => {
        setDialog((current) => ({
            type: "history",
            person: current.person,
            refresh: (current.refresh || 0) + 1,
        }));
        reload();
    };
    return (
        <section className="panel finance-panel">
            <div className="attendance-top">
                <div>
                    <h2>{t("Subscriptions")}</h2>
                    <p>
                        {t(
                            "What each member, staff member and administrator gave to the club.",
                        )}
                    </p>
                </div>
                <div className="finance-total">
                    <small>{t("Total received")}</small>
                    <strong>{dh(data.total_in)}</strong>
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
                    {roleOrder
                        .filter((key) => key !== "super_admin" || count(key))
                        .map((key) => (
                            <button
                                key={key}
                                aria-pressed={role === key}
                                onClick={() => setRole(key)}
                            >
                                {t(roleLabels[key])}
                                <span>{count(key)}</span>
                            </button>
                        ))}
                </div>
            </div>
            <div className="table-scroll">
                <table className="users-table finance-table">
                    <thead>
                        <tr>
                            <th>{t("Full name")}</th>
                            <th>{t("Role")}</th>
                            <th>{t("Total paid")}</th>
                            <th>{t("Actions")}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {shown.map((person) => (
                            <tr key={person.id}>
                                <td>
                                    <span className="person-cell">
                                        <Avatar user={person} />
                                        <span>
                                            <strong>{person.name}</strong>
                                            <small className="block muted">
                                                {person.email}
                                            </small>
                                        </span>
                                    </span>
                                </td>
                                <td>
                                    <span
                                        className={"badge role-" + person.role}
                                    >
                                        {t(person.role)}
                                    </span>
                                </td>
                                <td>
                                    <strong className="finance-amount">
                                        {dh(person.paid)}
                                    </strong>
                                    {person.last_paid_on && (
                                        <small className="block muted">
                                            {t("Last payment {date}", {
                                                date: dayLabel(
                                                    person.last_paid_on,
                                                ),
                                            })}
                                        </small>
                                    )}
                                </td>
                                <td>
                                    <div className="community-actions">
                                        <button
                                            className="button primary small"
                                            onClick={() =>
                                                setDialog({
                                                    type: "add",
                                                    person,
                                                })
                                            }
                                        >
                                            <Plus size={14} />
                                            {t("Add a payment")}
                                        </button>
                                        <button
                                            className="button secondary small"
                                            disabled={!person.payments}
                                            onClick={() =>
                                                setDialog({
                                                    type: "history",
                                                    person,
                                                })
                                            }
                                        >
                                            <History size={14} />
                                            {t("Payments")}
                                            <span>{person.payments}</span>
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {!shown.length && (
                    <p className="muted finance-empty">
                        {t("No one matches this search.")}
                    </p>
                )}
            </div>
            {dialog?.type === "add" && (
                <PaymentDialog
                    {...{ api, Modal }}
                    member={dialog.person}
                    close={() => setDialog(null)}
                    saved={done}
                />
            )}
            {dialog?.type === "edit" && (
                <PaymentDialog
                    {...{ api, Modal }}
                    member={dialog.person}
                    payment={dialog.payment}
                    close={() => setDialog(null)}
                    saved={backToHistory}
                />
            )}
            {dialog?.type === "history" && (
                <PaymentHistory
                    key={dialog.refresh || "history"}
                    {...{ api, Modal }}
                    member={dialog.person}
                    close={() => setDialog(null)}
                    changed={reload}
                    edit={(payment) =>
                        setDialog({
                            type: "edit",
                            person: dialog.person,
                            payment,
                        })
                    }
                />
            )}
        </section>
    );
}

const EXPENSES_PER_PAGE = 10;

function Expenses({ data, api, Modal, reload }) {
    const [dialog, setDialog] = useState(null),
        [error, setError] = useState(""),
        [page, setPage] = useState(1);
    /* Ten expenses per page; deleting the last one of a page steps back. */
    const pages = Math.max(
            1,
            Math.ceil(data.expenses.length / EXPENSES_PER_PAGE),
        ),
        current = Math.min(page, pages),
        visible = data.expenses.slice(
            (current - 1) * EXPENSES_PER_PAGE,
            current * EXPENSES_PER_PAGE,
        );
    const done = () => {
        setDialog(null);
        reload();
    };
    async function remove(expense) {
        if (!window.confirm(t("Delete this expense?"))) return;
        setError("");
        try {
            await api(`admin/finance/expenses/${expense.id}`, {
                method: "DELETE",
            });
            reload();
        } catch (e) {
            setError(e.message);
        }
    }
    return (
        <section className="panel finance-panel">
            <div className="attendance-top">
                <div>
                    <h2>{t("Expenses")}</h2>
                    <p>
                        {t(
                            "The circle is the money the club received. Each expense takes its share.",
                        )}
                    </p>
                </div>
                <button
                    className="button primary"
                    onClick={() => setDialog({ type: "add" })}
                >
                    <Plus size={16} />
                    {t("Add an expense")}
                </button>
            </div>
            <ErrorMessage error={error} />
            <div className="finance-expenses">
                <SpendingRing
                    total={data.total_in}
                    expenses={data.expenses}
                    remaining={data.balance}
                />
                <div className="expense-side">
                    <dl className="finance-figures">
                        <div>
                            <dt>{t("Total received")}</dt>
                            <dd>{dh(data.total_in)}</dd>
                        </div>
                        <div>
                            <dt>{t("Total spent")}</dt>
                            <dd>{dh(data.total_out)}</dd>
                        </div>
                        <div>
                            <dt>{t("Money left")}</dt>
                            <dd>{dh(data.balance)}</dd>
                        </div>
                    </dl>
                    <ul className="expense-legend">
                        <li className="is-left">
                            <i style={{ background: "var(--finance-left)" }} />
                            <span>
                                <strong>{t("Money left")}</strong>
                            </span>
                            <span className="expense-amount">
                                <b>{dh(data.balance)}</b>
                                <em>{percent(data.balance, data.total_in)}%</em>
                            </span>
                        </li>
                        {visible.map((expense) => (
                            <li key={expense.id}>
                                <i style={{ background: expense.color }} />
                                <span>
                                    <strong dir="auto">{expense.title}</strong>
                                    <small className="block muted">
                                        {dayLabel(expense.spent_on)}
                                        {expense.note
                                            ? ` · ${expense.note}`
                                            : ""}
                                    </small>
                                </span>
                                <span className="expense-amount">
                                    <b>{dh(expense.amount)}</b>
                                    <em>
                                        {percent(expense.amount, data.total_in)}
                                        %
                                    </em>
                                </span>
                                <span className="community-actions">
                                    <button
                                        className="icon-button"
                                        aria-label={t("Edit")}
                                        onClick={() =>
                                            setDialog({ type: "edit", expense })
                                        }
                                    >
                                        <Edit3 size={16} />
                                    </button>
                                    <button
                                        className="icon-button danger"
                                        aria-label={t("Delete")}
                                        onClick={() => remove(expense)}
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </span>
                            </li>
                        ))}
                    </ul>
                    {!data.expenses.length && (
                        <p className="muted">{t("No expense recorded yet.")}</p>
                    )}
                    {pages > 1 && (
                        <nav
                            className="finance-pager"
                            aria-label={t("Expenses")}
                        >
                            <button
                                className="button secondary small"
                                disabled={current === 1}
                                onClick={() => setPage(current - 1)}
                            >
                                <ChevronLeft size={14} />
                                {t("Previous")}
                            </button>
                            <span>
                                {t("Page {page} of {pages}", {
                                    page: current,
                                    pages,
                                })}
                            </span>
                            <button
                                className="button secondary small"
                                disabled={current === pages}
                                onClick={() => setPage(current + 1)}
                            >
                                {t("Next")}
                                <ChevronRight size={14} />
                            </button>
                        </nav>
                    )}
                </div>
            </div>
            {dialog && (
                <ExpenseDialog
                    {...{ api, Modal }}
                    expense={dialog.expense}
                    close={() => setDialog(null)}
                    saved={done}
                />
            )}
        </section>
    );
}

/** Money of the club: what people paid in, and what the club spent. */
export default function Finance({ api, Modal, liveTick = 0 }) {
    const [data, setData] = useState(null),
        [error, setError] = useState(""),
        [tab, setTab] = useState("subscriptions");
    const reload = useCallback(
        () =>
            api("admin/finance")
                .then((result) => {
                    setData(result);
                    setError("");
                })
                .catch((e) => setError(e.message)),
        [api],
    );
    useEffect(() => {
        reload();
    }, [reload, liveTick]);
    if (error && !data) return <ErrorMessage error={error} />;
    if (!data) return <p className="muted">{t("Loading…")}</p>;
    return (
        <div className="finance-page">
            <div className="tabs finance-tabs" role="tablist">
                {[
                    ["subscriptions", "Subscriptions"],
                    ["expenses", "Expenses"],
                ].map(([key, label]) => (
                    <button
                        key={key}
                        role="tab"
                        aria-selected={tab === key}
                        className={tab === key ? "active" : ""}
                        onClick={() => setTab(key)}
                    >
                        {t(label)}
                    </button>
                ))}
            </div>
            {tab === "subscriptions" ? (
                <Subscriptions {...{ data, api, Modal, reload }} />
            ) : (
                <Expenses {...{ data, api, Modal, reload }} />
            )}
        </div>
    );
}

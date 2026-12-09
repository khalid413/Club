import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { QRCodeSVG } from "qrcode.react";
import {
    Globe2,
    Star,
    MessageSquare,
    ArrowUpRight,
    ArrowRight,
    Bell,
    CalendarDays,
    Check,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock3,
    Copy,
    Download,
    Edit3,
    KeyRound,
    LayoutDashboard,
    LogOut,
    MapPin,
    Menu,
    Plus,
    QrCode,
    ScanLine,
    Send,
    Search,
    ShieldCheck,
    Ticket,
    Trash2,
    UserCog,
    UserRound,
    UserRoundCheck,
    Users,
    Wallet,
    X,
} from "lucide-react";
import "../css/fonts.css";
import "../css/app.css";
import "../css/club.css";
import {
    t,
    useLocale,
    localeTag,
    LanguageSwitcher,
    weekdays,
    validationMessage,
    loadMessages,
} from "./i18n";
import AuthFlow from "./Auth";
import Account from "./Account";
import Avatar from "./Avatar";
import Kiosk from "./Kiosk";
import { printAttendanceList } from "./attendancePdf";
import { playTone } from "./scanTone";
import EventCoordinatorsEditor, {
    appendCoordinators,
    coordinatorsFrom,
} from "./EventCoordinatorsEditor";
import PasswordInput from "./PasswordInput";
import Skeleton from "./Skeleton";
import VisitCalendar from "./VisitCalendar";
const SiteManager = lazy(() => import("./SiteManager"));
const Finance = lazy(() => import("./Finance"));
import {
    NotificationPanel,
    PushPrompt,
    useNotifications,
    forgetDevice,
} from "./Notifications";
import {
    AbsenceList,
    AbsenceReviewDialog,
    MeetingBar,
    MemberAbsences,
    reasonLabel,
} from "./Absences";
import { siteText } from "./siteLabels";
import { setLanguage } from "./i18n";
const requestedEvent = new URLSearchParams(location.search).get("event");
if (/^[0-9]+$/.test(requestedEvent ?? "")) {
    try {
        localStorage.setItem("club-next-event", requestedEvent);
    } catch {
        /* The shortcut is optional. */
    }
}
const requestedLanguage = new URLSearchParams(location.search).get("lang");
if (["fr", "ar", "en"].includes(requestedLanguage))
    setLanguage(requestedLanguage);
import {
    Norms,
    AwardDialog,
    RemarkDialog,
    HistoryDialog,
    Leaderboard,
    UsersPage,
    Complaints,
    RemarkBadge,
    MemberCard,
} from "./Community";

/** Sends a request with XMLHttpRequest, the only way a browser reports how much of an upload has left. */
function sendWithProgress(url, { method, headers, body }, onProgress) {
    return new Promise((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open(method || "POST", url);
        Object.entries(headers).forEach(([name, value]) =>
            request.setRequestHeader(name, value),
        );
        request.upload.onprogress = (event) =>
            event.lengthComputable && onProgress(event.loaded / event.total);
        request.onload = () => {
            let data = {};
            try {
                data = JSON.parse(request.responseText);
            } catch {
                /* An empty or non-JSON answer is treated as no data. */
            }
            resolve({
                ok: request.status >= 200 && request.status < 300,
                data,
            });
        };
        request.onerror = () =>
            reject(new Error(t("Something went wrong. Please try again.")));
        request.send(body);
    });
}

/** Calls the API. Pass `onProgress(fraction)` with a FormData body to follow an upload. */
async function api(path, options = {}) {
    const { onProgress, ...request } = options;
    const form = request.body instanceof FormData;
    const settings = {
        credentials: "same-origin",
        ...request,
        headers: {
            Accept: "application/json",
            "X-CSRF-TOKEN": document.querySelector('meta[name="csrf-token"]')
                .content,
            ...(form ? {} : { "Content-Type": "application/json" }),
            ...request.headers,
        },
        body: request.body
            ? form
                ? request.body
                : JSON.stringify(request.body)
            : undefined,
    };
    let response, data;
    if (onProgress && form) {
        const result = await sendWithProgress(
            "/api/" + path,
            settings,
            onProgress,
        );
        response = { ok: result.ok };
        data = result.data;
    } else {
        response = await fetch("/api/" + path, settings);
        data = await response.json().catch(() => ({}));
    }
    if (data.csrf)
        document.querySelector('meta[name="csrf-token"]').content = data.csrf;
    if (!response.ok)
        throw new Error(
            data.errors
                ? Object.entries(data.errors)
                      .flatMap(([field, errors]) =>
                          errors.map((message) =>
                              validationMessage(field, message),
                          ),
                      )
                      .filter(
                          (message, index, list) =>
                              list.indexOf(message) === index,
                      )
                      .join(" ")
                : t(data.message || "Something went wrong. Please try again."),
        );
    return data;
}
const today = () =>
    new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Casablanca",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
const dateLabel = (value, options = {}) =>
    new Date(
        value.length === 10 ? value + "T12:00:00" : value,
    ).toLocaleDateString(localeTag(), {
        timeZone: "Africa/Casablanca",
        day: "numeric",
        month: "long",
        ...options,
    });
const timeLabel = (value) =>
    value.includes("T")
        ? new Date(value).toLocaleTimeString(localeTag(), {
              timeZone: "Africa/Casablanca",
              hour: "2-digit",
              minute: "2-digit",
          })
        : value.slice(11, 16);
/** Time spent between the check-in and the exit, such as "1 h 20 min". */
const stayLabel = (from, to) => {
    const minutes = Math.max(
        0,
        Math.round(
            (new Date(to.replace(" ", "T")) -
                new Date(from.replace(" ", "T"))) /
                60000,
        ),
    );
    return minutes >= 60
        ? Math.floor(minutes / 60) +
              " h " +
              String(minutes % 60).padStart(2, "0")
        : minutes + " min";
};
function Brand() {
    const locale = useLocale();
    return (
        <div className="brand club-identity">
            <img
                src="/images/club/club-logo.webp"
                alt="Club Élite des Jeunes"
            />
            <span>
                {locale === "ar" ? "نادي نخبة" : "Club Élite"}
                <small>{locale === "ar" ? "الشباب" : "des Jeunes"}</small>
            </span>
        </div>
    );
}
function Empty({ icon: Icon = Users, title, children }) {
    return (
        <div className="empty">
            <span className="empty-icon">
                <Icon size={28} />
            </span>
            <h3>{title}</h3>
            <p>{children}</p>
        </div>
    );
}
function Modal({ title, subtitle, children, close, wide = false }) {
    const ref = useRef();
    useEffect(() => {
        const prior = document.activeElement;
        ref.current?.focus();
        const key = (e) => {
            if (e.key === "Escape") close();
            if (e.key === "Tab") {
                const els = ref.current.querySelectorAll(
                    'button,input,select,textarea,[tabindex="0"]',
                );
                const first = els[0],
                    last = els[els.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last?.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first?.focus();
                }
            }
        };
        document.addEventListener("keydown", key);
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.removeEventListener("keydown", key);
            document.body.style.overflow = prev;
            prior?.focus();
        };
    }, []);
    return (
        <div
            className="modal-backdrop"
            onClick={(e) => e.target === e.currentTarget && close()}
        >
            <section
                className={"modal " + (wide ? "wide" : "")}
                role="dialog"
                aria-modal="true"
                aria-label={title}
                tabIndex={-1}
                ref={ref}
            >
                <div className="modal-head">
                    <div>
                        <h2>{title}</h2>
                        {subtitle && <p>{subtitle}</p>}
                    </div>
                    <button
                        className="icon-button"
                        onClick={close}
                        aria-label={t("Close dialog")}
                    >
                        <X />
                    </button>
                </div>
                {children}
            </section>
        </div>
    );
}
function TicketCard({ ticket, pending = false, role = "member" }) {
    const download = () => {
        const svg = document.querySelector(".ticket-qr svg");
        const blob = new Blob([new XMLSerializer().serializeToString(svg)], {
            type: "image/svg+xml",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "club-membership-qr.svg";
        a.click();
        URL.revokeObjectURL(url);
    };
    return (
        <div className="ticket-card">
            <span className="eyebrow">
                {pending
                    ? t("Membership request")
                    : t(
                          role === "super_admin"
                              ? "Super administrator pass"
                              : role === "admin"
                                ? "Administrator pass"
                                : role === "staff"
                                  ? "Staff pass"
                                  : "Membership pass",
                      )}
            </span>
            <div className="ticket-qr">
                <QRCodeSVG
                    value={JSON.stringify(ticket)}
                    size={220}
                    level="M"
                    marginSize={4}
                />
            </div>
            <h2>{ticket.name}</h2>
            <p>
                <bdi dir="ltr">{ticket.email}</bdi>
            </p>
            <p>
                <bdi dir="ltr">{ticket.phone}</bdi>
            </p>
            <span
                className={
                    "badge " +
                    (pending
                        ? "amber"
                        : role === "member"
                          ? "green"
                          : "role-" + role)
                }
            >
                {pending
                    ? t("Awaiting activation")
                    : role === "member"
                      ? t("Active member")
                      : t(role)}
            </span>
            <div className="ticket-note">
                {pending
                    ? t(
                          "Keep this page open or come back later. Once an administrator approves your request, you will get an email with your password.",
                      )
                    : t(
                          "Show this code to your club manager when you arrive. Your visit will be recorded in seconds.",
                      )}
            </div>
            <button className="button secondary full" onClick={download}>
                <Download size={17} />
                {t("Save QR ticket")}
            </button>
        </div>
    );
}
function Scanner({ mode, close, onResult }) {
    const [error, setError] = useState(""),
        [busy, setBusy] = useState(false),
        [camera, setCamera] = useState(false);
    const [last, setLast] = useState(null),
        [recent, setRecent] = useState([]),
        [sound, setSound] = useState(true);
    const scannerRef = useRef(null),
        lock = useRef(false),
        mounted = useRef(true),
        audio = useRef(null),
        seen = useRef(new Map());
    const tone = (kind) => playTone(audio, kind, sound);
    useEffect(
        () => () => {
            mounted.current = false;
            audio.current?.close?.();
            const scanner = scannerRef.current;
            if (scanner?.isScanning) scanner.stop().catch(() => {});
        },
        [],
    );
    async function submit(code) {
        const key = String(code),
            now = Date.now();
        if (lock.current || now - (seen.current.get(key) || 0) < 4000) return;
        lock.current = true;
        seen.current.set(key, now);
        setBusy(true);
        setError("");
        try {
            const data = await api("admin/scan", {
                method: "POST",
                body: { code, mode },
            });
            if (mode === "activation") {
                if (scannerRef.current?.isScanning)
                    await scannerRef.current.stop();
                onResult(data);
                return;
            }
            tone(data.duplicate ? "again" : "ok");
            if (!mounted.current) return;
            setLast({ name: data.user.name, duplicate: data.duplicate });
            if (!data.duplicate)
                setRecent((list) =>
                    [{ id: data.user.id, name: data.user.name }, ...list].slice(
                        0,
                        6,
                    ),
                );
            onResult(data);
        } catch (e) {
            tone("error");
            if (mounted.current) {
                setLast(null);
                setError(e.message);
            }
        } finally {
            lock.current = false;
            if (mounted.current) setBusy(false);
        }
    }
    async function start() {
        setError("");
        try {
            const { Html5Qrcode } = await import("html5-qrcode");
            const s = scannerRef.current || new Html5Qrcode("qr-reader");
            scannerRef.current = s;
            // Created here, from the click, so the browser allows the sounds later.
            const Context = window.AudioContext || window.webkitAudioContext;
            if (Context && !audio.current) audio.current = new Context();
            audio.current?.resume?.();
            await s.start(
                { facingMode: "environment" },
                { fps: 8, qrbox: { width: 230, height: 230 } },
                submit,
                () => {},
            );
            if (!mounted.current) {
                await s.stop();
                return;
            }
            setCamera(true);
        } catch (e) {
            setError(
                t(
                    "Camera unavailable. Allow camera access on an HTTPS connection, or scan an image below.",
                ),
            );
        }
    }
    async function file(e) {
        const image = e.target.files[0];
        if (!image) return;
        try {
            const { Html5Qrcode } = await import("html5-qrcode");
            const s = scannerRef.current || new Html5Qrcode("qr-reader");
            scannerRef.current = s;
            if (s.isScanning) await s.stop();
            setCamera(false);
            const code = await s.scanFile(image, true);
            await submit(code);
        } catch (e) {
            setError(t("No readable QR code found. Try a clearer image."));
        }
    }
    return (
        <Modal
            title={
                mode === "activation"
                    ? t("Scan a registration ticket")
                    : t("Welcome them in")
            }
            subtitle={
                mode === "activation"
                    ? t("Scan a new member’s ticket to activate their account.")
                    : t("Scan a member’s QR code to record their arrival.")
            }
            close={close}
        >
            <div className="scan-area">
                <div id="qr-reader" />
                {!camera && <ScanLine size={58} />}
            </div>
            {!camera && (
                <button
                    className="button primary full"
                    onClick={start}
                    disabled={busy}
                >
                    <ScanLine size={18} />
                    {t("Open camera")}
                </button>
            )}
            <label className="upload-label">
                {t("Or scan a saved QR image")}
                <input
                    type="file"
                    accept="image/*"
                    onChange={file}
                    disabled={busy}
                />
            </label>
            <details>
                <summary>{t("Use a ticket code instead")}</summary>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        submit(new FormData(e.currentTarget).get("code"));
                    }}
                >
                    <label>
                        {t("Ticket code or QR contents")}
                        <textarea
                            name="code"
                            required
                            placeholder={t(
                                "Paste the ticket token or QR contents",
                            )}
                        />
                    </label>
                    <button className="button secondary full" disabled={busy}>
                        {t("Check ticket")}
                    </button>
                </form>
            </details>
            {mode === "attendance" && (
                <div className="scan-status">
                    <label className="scan-sound">
                        <input
                            type="checkbox"
                            checked={sound}
                            onChange={(e) => setSound(e.target.checked)}
                        />
                        {t("Sound")}
                    </label>
                    <div
                        className={
                            "scan-result" +
                            (last ? (last.duplicate ? " again" : " ok") : "")
                        }
                        role="status"
                        aria-live="polite"
                    >
                        {last ? (
                            <>
                                <CheckCircle2 size={22} aria-hidden="true" />
                                <span dir="auto">
                                    {t(
                                        last.duplicate
                                            ? "{name} has already checked in today."
                                            : "{name} checked in successfully.",
                                        { name: last.name },
                                    )}
                                </span>
                            </>
                        ) : (
                            <span>{t("Ready for the next member.")}</span>
                        )}
                    </div>
                    {recent.length > 0 && (
                        <ul className="scan-recent">
                            {recent.map((item) => (
                                <li key={item.id} dir="auto">
                                    <Check size={14} aria-hidden="true" />
                                    {item.name}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
            {error && (
                <p className="error" role="alert">
                    {error}
                </p>
            )}
        </Modal>
    );
}
/** Shown after an approval: the login and the password to hand over, with a copy button. */
function CredentialsDialog({ member, password, close }) {
    const [copied, setCopied] = useState(false);
    const text = member.email + "\n" + password;
    async function copy() {
        try {
            await navigator.clipboard.writeText(text);
        } catch {
            const area = document.createElement("textarea");
            area.value = text;
            document.body.appendChild(area);
            area.select();
            document.execCommand("copy");
            area.remove();
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
    }
    return (
        <Modal
            title={t("Account activated")}
            subtitle={t(
                "The member also received these details by email. Copy them if you want to send them yourself.",
            )}
            close={close}
        >
            <div className="credentials">
                <div className="member-summary">
                    <Avatar user={member} large />
                    <div>
                        <h3>{member.name}</h3>
                        <span className="badge green">{t("Active")}</span>
                    </div>
                </div>
                <dl className="credentials-box">
                    <div>
                        <dt>{t("Email")}</dt>
                        <dd dir="ltr">{member.email}</dd>
                    </div>
                    <div>
                        <dt>{t("Phone")}</dt>
                        <dd dir="ltr">{member.phone}</dd>
                    </div>
                    <div>
                        <dt>{t("Temporary password")}</dt>
                        <dd dir="ltr" className="credentials-password">
                            {password}
                        </dd>
                    </div>
                </dl>
                <div className="modal-actions">
                    <button className="button secondary" onClick={close}>
                        {t("Close")}
                    </button>
                    <button className="button primary" onClick={copy}>
                        {copied ? <Check size={16} /> : <Copy size={16} />}
                        {copied ? t("Copied") : t("Copy login and password")}
                    </button>
                </div>
            </div>
        </Modal>
    );
}
/** Several approvals at once: one line per member and a single button to copy them all. */
function CredentialsList({ done, close }) {
    const [copied, setCopied] = useState(false);
    const text = done
        .map(
            ({ member, password }) =>
                member.name + "\n" + member.email + "\n" + password,
        )
        .join("\n\n");
    async function copy() {
        try {
            await navigator.clipboard.writeText(text);
        } catch {
            const area = document.createElement("textarea");
            area.value = text;
            document.body.appendChild(area);
            area.select();
            document.execCommand("copy");
            area.remove();
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
    }
    return (
        <Modal
            title={
                done.length === 1
                    ? t("Account activated")
                    : t("{count} accounts activated", { count: done.length })
            }
            subtitle={t(
                "Each member also received these details by email. Copy them if you want to send them yourself.",
            )}
            close={close}
        >
            <ul className="credentials-list">
                {done.map(({ member, password }) => (
                    <li key={member.id}>
                        <strong>{member.name}</strong>
                        <span dir="ltr">{member.email}</span>
                        <code dir="ltr">{password}</code>
                    </li>
                ))}
            </ul>
            <div className="modal-actions">
                <button className="button secondary" onClick={close}>
                    {t("Close")}
                </button>
                <button className="button primary" onClick={copy}>
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                    {copied ? t("Copied") : t("Copy all")}
                </button>
            </div>
        </Modal>
    );
}
function MemberForm({ member, close, saved, refuse, approved, canDelete }) {
    const [busy, setBusy] = useState(false),
        [confirmDelete, setConfirmDelete] = useState(false),
        [error, setError] = useState("");
    async function remove() {
        setBusy(true);
        try {
            await api("admin/users/" + member.id, { method: "DELETE" });
            saved(t("Account deleted."));
        } catch (e) {
            setError(e.message);
            setConfirmDelete(false);
        } finally {
            setBusy(false);
        }
    }
    const pending = member.status === "pending";
    async function submit(e) {
        e.preventDefault();
        setBusy(true);
        try {
            const fields = Object.fromEntries(new FormData(e.currentTarget));
            if (pending && !fields.password) delete fields.password;
            const result = await api("admin/users/" + member.id, {
                method: "PATCH",
                body: fields,
            });
            if (pending) approved({ ...member, ...result });
            else saved(t("Member updated."));
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <Modal
            title={
                pending
                    ? t("Approve a membership request")
                    : t("Member details")
            }
            subtitle={
                pending
                    ? t(
                          "Review their details, then approve. They get an email with their login.",
                      )
                    : t("Manage contact details and account access.")
            }
            close={close}
        >
            <div className="member-summary">
                <Avatar user={member} large />
                <div>
                    <h3>{member.name}</h3>
                    <span className={"badge " + (pending ? "amber" : "green")}>
                        {t(member.status)}
                    </span>
                </div>
            </div>
            <form onSubmit={submit}>
                <label>
                    {t("Full name")}
                    <input name="name" defaultValue={member.name} required />
                </label>
                <div className="form-row">
                    <label>
                        {t("Email")}
                        <input
                            name="email"
                            type="email"
                            defaultValue={member.email}
                            required
                        />
                    </label>
                    <label>
                        {t("Phone")}
                        <input
                            name="phone"
                            defaultValue={member.phone}
                            required
                            pattern="\+?[0-9]{8,15}"
                        />
                    </label>
                </div>
                <PasswordInput
                    label={
                        pending
                            ? t("First password (optional)")
                            : t("Reset password (optional)")
                    }
                    name="password"
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    placeholder={
                        pending
                            ? t("Leave empty to generate one")
                            : t("At least 8 characters")
                    }
                />
                <p className="form-help">
                    {t(
                        pending
                            ? "The member receives a welcome email with their login and password."
                            : "Share the email or phone and password directly with the member.",
                    )}
                </p>
                {!pending && (
                    <label>
                        {t("Account status")}
                        <select name="status" defaultValue={member.status}>
                            <option value="active">{t("Active")}</option>
                            <option value="suspended">{t("Suspended")}</option>
                        </select>
                    </label>
                )}
                {error && <p className="error">{error}</p>}
                {confirmDelete && (
                    <p className="error" role="alert">
                        {t(
                            "Delete {name} permanently? This cannot be undone. Their check-ins, stars and remarks stay in the club history.",
                            { name: member.name },
                        )}
                    </p>
                )}
                <div
                    className={
                        pending
                            ? "request-actions"
                            : canDelete
                              ? "form-actions-row"
                              : undefined
                    }
                >
                    {pending && (
                        <button
                            type="button"
                            className="button destructive"
                            disabled={busy}
                            onClick={() => refuse(member)}
                        >
                            <X size={18} />
                            {t("Refuse")}
                        </button>
                    )}
                    <button
                        className={"button primary" + (pending ? "" : " full")}
                        disabled={busy}
                    >
                        {busy
                            ? t("Saving…")
                            : pending
                              ? t("Approve and create account")
                              : t("Save changes")}
                        <Check size={18} />
                    </button>
                    {canDelete && !pending && (
                        <button
                            type="button"
                            className="button destructive"
                            disabled={busy}
                            onClick={() =>
                                confirmDelete
                                    ? remove()
                                    : setConfirmDelete(true)
                            }
                        >
                            <Trash2 size={18} />
                            {confirmDelete ? t("Yes, delete") : t("Delete")}
                        </button>
                    )}
                </div>
            </form>
        </Modal>
    );
}
/** Asks for the secret code before a user becomes a super administrator. */
function SuperAdminCodeDialog({ member, close, done }) {
    const [busy, setBusy] = useState(false),
        [error, setError] = useState("");
    async function submit(e) {
        e.preventDefault();
        setBusy(true);
        try {
            const code = new FormData(e.currentTarget).get("code");
            const changed = await api(`admin/users/${member.id}/role`, {
                method: "PATCH",
                body: { role: "super_admin", code },
            });
            done(changed);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <Modal
            title={t("Make super administrator")}
            subtitle={t(
                "A super administrator can delete accounts and manage everything. Enter the secret code to continue.",
            )}
            close={close}
        >
            <form onSubmit={submit} className="stack">
                <p>
                    <strong dir="auto">{member.name}</strong>
                </p>
                <label>
                    {t("Secret code")}
                    <input
                        name="code"
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        required
                        autoFocus
                    />
                </label>
                {error && <p className="error">{error}</p>}
                <button className="button primary full" disabled={busy}>
                    {busy ? t("Saving…") : t("Confirm")}
                    <Check size={18} />
                </button>
            </form>
        </Modal>
    );
}
const eventLanguages = [
    ["fr", "Français"],
    ["ar", "العربية"],
    ["en", "English"],
];

/** The title and description of an event in a language; French is the fallback. */
const eventText = (event, language) => ({
    title: event.translations?.[language]?.title || event.title,
    description:
        event.translations?.[language]?.description || event.description,
});

function EventForm({ event, members, close, saved }) {
    const [selected, setSelected] = useState(
            event?.recipients?.map((x) => x.id) || [],
        ),
        [error, setError] = useState(""),
        [busy, setBusy] = useState(false),
        [dateComingSoon, setDateComingSoon] = useState(
            Boolean(event && !event.starts_at),
        ),
        [tab, setTab] = useState("fr"),
        [texts, setTexts] = useState({
            fr: {
                title: event?.title || "",
                description: event?.description || "",
            },
            ar: {
                title: event?.translations?.ar?.title || "",
                description: event?.translations?.ar?.description || "",
            },
            en: {
                title: event?.translations?.en?.title || "",
                description: event?.translations?.en?.description || "",
            },
        }),
        [removedPhotos, setRemovedPhotos] = useState([]),
        [step, setStep] = useState(1),
        [coordinators, setCoordinators] = useState(() =>
            coordinatorsFrom(event),
        ),
        [albums, setAlbums] = useState([]);
    useEffect(() => {
        api("admin/site")
            .then((site) =>
                setAlbums(site.contents.filter((c) => c.kind === "album")),
            )
            .catch(() => setAlbums([]));
    }, []);
    const setText = (field, value) =>
        setTexts({ ...texts, [tab]: { ...texts[tab], [field]: value } });
    const localDate = event?.starts_at
        ? new Date(
              new Date(event.starts_at).getTime() -
                  new Date(event.starts_at).getTimezoneOffset() * 60000,
          )
              .toISOString()
              .slice(0, 16)
        : "";
    async function submit(e) {
        e.preventDefault();
        if (!texts.fr.title.trim() || !texts.fr.description.trim()) {
            setStep(1);
            setTab("fr");
            setError(t("The French title and description are required."));
            return;
        }
        if (step === 1) {
            setError("");
            setStep(2);
            return;
        }
        if (coordinators.some((item) => !item.name.trim())) {
            setError(t("Each coordinator needs a name."));
            return;
        }
        setBusy(true);
        setError("");
        const data = new FormData(e.currentTarget);
        data.set("title", texts.fr.title);
        data.set("description", texts.fr.description);
        for (const code of ["ar", "en"]) {
            data.set(`translations[${code}][title]`, texts[code].title);
            data.set(
                `translations[${code}][description]`,
                texts[code].description,
            );
        }
        selected.forEach((id) => data.append("recipients[]", id));
        removedPhotos.forEach((id) => data.append("remove_photos[]", id));
        appendCoordinators(data, coordinators);
        data.set("date_coming_soon", dateComingSoon ? "1" : "0");
        if (dateComingSoon) data.delete("starts_at");
        else
            data.set(
                "starts_at",
                new Date(data.get("starts_at")).toISOString(),
            );
        try {
            await api("admin/events" + (event ? "/" + event.id : ""), {
                method: "POST",
                body: data,
            });
            saved(event ? t("Event updated.") : t("Event created."));
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    const keptPhotos = (event?.photos || []).filter(
        (photo) => !removedPhotos.includes(photo.id),
    );
    return (
        <Modal
            title={event ? t("Edit the event") : t("Create an event")}
            subtitle={t("Members are notified when a new event is created.")}
            close={close}
            wide
        >
            <form onSubmit={submit}>
                <ol className="event-steps" aria-label={t("Steps")}>
                    {[t("Event details"), t("Coordinators")].map(
                        (label, index) => (
                            <li
                                key={label}
                                aria-current={
                                    step === index + 1 ? "step" : undefined
                                }
                                className={step > index ? "is-reached" : ""}
                            >
                                <span>{index + 1}</span>
                                {label}
                            </li>
                        ),
                    )}
                </ol>
                <div
                    className="event-languages"
                    role="group"
                    aria-label={t("Language")}
                >
                    {eventLanguages.map(([code, name]) => (
                        <button
                            type="button"
                            key={code}
                            aria-pressed={tab === code}
                            onClick={() => setTab(code)}
                        >
                            {name}
                            <span
                                className={
                                    "language-state " +
                                    (texts[code].title.trim() &&
                                    texts[code].description.trim()
                                        ? "is-complete"
                                        : "is-missing")
                                }
                                aria-hidden="true"
                            />
                        </button>
                    ))}
                </div>
                <p className="form-help">
                    {t(
                        "French is required. Arabic and English fall back to French when left empty.",
                    )}
                </p>
                <div hidden={step !== 1}>
                    <label>
                        {t("Event title")}
                        <input
                            value={texts[tab].title}
                            onChange={(e) => setText("title", e.target.value)}
                            dir={tab === "ar" ? "rtl" : "ltr"}
                            placeholder={t("e.g. Public speaking workshop")}
                            maxLength={150}
                        />
                    </label>
                    <label>
                        {t("Description")}
                        <textarea
                            value={texts[tab].description}
                            onChange={(e) =>
                                setText("description", e.target.value)
                            }
                            dir={tab === "ar" ? "rtl" : "ltr"}
                            placeholder={t("Tell members what to expect…")}
                            maxLength={5000}
                            rows={3}
                        />
                    </label>
                    <div className="form-row">
                        <div className="event-date-field">
                            <label>
                                {t("Date & time")}
                                <input
                                    name="starts_at"
                                    type="datetime-local"
                                    defaultValue={localDate}
                                    required={!dateComingSoon}
                                    disabled={dateComingSoon}
                                />
                            </label>
                            <label className="check-option">
                                <input
                                    type="checkbox"
                                    checked={dateComingSoon}
                                    onChange={(e) =>
                                        setDateComingSoon(e.target.checked)
                                    }
                                />
                                {t("Date coming soon")}
                            </label>
                        </div>
                        <label>
                            {t("Location")}
                            <input
                                name="location"
                                defaultValue={event?.location}
                                placeholder={t("e.g. The club lounge")}
                            />
                        </label>
                    </div>
                    <div className="form-row">
                        <label>
                            {t("Capacity")}
                            <span className="muted">{t("(optional)")}</span>
                            <input
                                name="capacity"
                                type="number"
                                min="1"
                                max="100000"
                                defaultValue={event?.capacity}
                                placeholder={t("Unlimited")}
                            />
                        </label>
                        <label>
                            {t("Cover image")}
                            <input
                                name="cover"
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                            />
                            <small>{t("JPG, PNG or WebP · max 5 MB")}</small>
                        </label>
                    </div>
                    <fieldset className="event-gallery">
                        <legend>{t("Photo gallery")}</legend>
                        {keptPhotos.length > 0 && (
                            <ul>
                                {keptPhotos.map((photo) => (
                                    <li key={photo.id}>
                                        <img
                                            src={"/storage/" + photo.path}
                                            alt=""
                                        />
                                        <button
                                            type="button"
                                            className="icon-button danger"
                                            aria-label={t("Remove this photo")}
                                            onClick={() =>
                                                setRemovedPhotos([
                                                    ...removedPhotos,
                                                    photo.id,
                                                ])
                                            }
                                        >
                                            <Trash2 size={15} />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <label>
                            {t("Add photos")}
                            <input
                                name="photos[]"
                                type="file"
                                multiple
                                accept="image/png,image/jpeg,image/webp"
                            />
                            <small>
                                {t(
                                    "JPG, PNG or WebP · max 5 MB each, up to 20 photos",
                                )}
                            </small>
                        </label>
                    </fieldset>
                    <label>
                        {t("Photo album")}
                        <span className="muted">{t("(optional)")}</span>
                        <select
                            name="album_id"
                            defaultValue={event?.album_id || ""}
                        >
                            <option value="">{t("No album")}</option>
                            {albums.map((album) => (
                                <option key={album.id} value={album.id}>
                                    {album.translations.fr?.title ||
                                        album.translations.en?.title}
                                    {album.published ? "" : " · " + t("Draft")}
                                </option>
                            ))}
                        </select>
                        <small>
                            {t(
                                "Link a past event to its album: the event page shows “See the photos”.",
                            )}
                        </small>
                    </label>
                    <label>
                        {t("Who’s invited?")}
                        <small>
                            {t(
                                "Leave everyone unselected to make this a general event.",
                            )}
                        </small>
                    </label>
                    <div className="recipient-list">
                        {members
                            .filter(
                                (m) =>
                                    m.status === "active" &&
                                    m.role === "member",
                            )
                            .map((m) => (
                                <label className="checkbox-label" key={m.id}>
                                    <input
                                        type="checkbox"
                                        checked={selected.includes(m.id)}
                                        onChange={(e) =>
                                            setSelected(
                                                e.target.checked
                                                    ? [...selected, m.id]
                                                    : selected.filter(
                                                          (id) => id !== m.id,
                                                      ),
                                            )
                                        }
                                    />
                                    <Avatar user={m} />
                                    <span>{m.name}</span>
                                </label>
                            ))}
                        {!members.some((m) => m.status === "active") && (
                            <p>
                                {t(
                                    "No active members yet. This event will be general.",
                                )}
                            </p>
                        )}
                    </div>
                    <p className="form-help">
                        <Users size={15} />
                        {selected.length
                            ? t("{count} members invited", {
                                  count: selected.length,
                              })
                            : t("Everyone in the club is invited")}
                    </p>
                    <p className="form-help event-visibility">
                        <Globe2 size={15} />
                        {selected.length
                            ? t(
                                  "Private: only the selected members see this event, in their space.",
                              )
                            : t(
                                  "Open: this event also appears on the public website.",
                              )}
                    </p>
                </div>
                <div hidden={step !== 2}>
                    <EventCoordinatorsEditor
                        list={coordinators}
                        setList={setCoordinators}
                        tab={tab}
                    />
                </div>
                {error && <p className="error">{error}</p>}
                {step === 1 ? (
                    <button className="button primary full">
                        {t("Next")}
                        <ArrowRight size={18} />
                    </button>
                ) : (
                    <div className="event-step-actions">
                        <button
                            type="button"
                            className="button secondary"
                            disabled={busy}
                            onClick={() => {
                                setError("");
                                setStep(1);
                            }}
                        >
                            {t("Back")}
                        </button>
                        <button className="button primary" disabled={busy}>
                            {busy
                                ? t("Saving…")
                                : event
                                  ? t("Save event")
                                  : t("Publish event")}
                            <ArrowUpRight size={18} />
                        </button>
                    </div>
                )}
            </form>
        </Modal>
    );
}
function Calendar({ date, setDate, month, setMonth, days, meetings = {} }) {
    const first = new Date(month + "-01T12:00:00");
    const offset = (first.getDay() + 6) % 7;
    const count = new Date(
        first.getFullYear(),
        first.getMonth() + 1,
        0,
    ).getDate();
    const move = (n) => {
        const d = new Date(first.getFullYear(), first.getMonth() + n, 1, 12);
        setMonth(
            `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
        );
    };
    return (
        <section className="panel calendar-panel">
            <div className="panel-title">
                <h3>
                    {dateLabel(month + "-01", {
                        month: "long",
                        year: "numeric",
                        day: undefined,
                    })}
                </h3>
                <div className="inline">
                    <button
                        className="icon-button"
                        onClick={() => move(-1)}
                        aria-label={t("Previous month")}
                    >
                        <ChevronLeft size={18} />
                    </button>
                    <button
                        className="icon-button"
                        onClick={() => move(1)}
                        aria-label={t("Next month")}
                    >
                        <ChevronRight size={18} />
                    </button>
                </div>
            </div>
            <div className="calendar-grid">
                {weekdays().map((d, i) => (
                    <span className="weekday" key={"w" + i}>
                        {d}
                    </span>
                ))}
                {Array.from({ length: offset }, (_, i) => (
                    <span key={"b" + i} />
                ))}
                {Array.from({ length: count }, (_, i) => {
                    const key = month + "-" + String(i + 1).padStart(2, "0");
                    return (
                        <button
                            key={key}
                            className={
                                "calendar-day " +
                                (date === key ? "selected " : "") +
                                (key === today() ? "today " : "") +
                                (key in meetings ? "has-meeting" : "")
                            }
                            onClick={() => setDate(key)}
                            aria-label={t("{date}: {count} check-ins", {
                                date: dateLabel(key),
                                count: days[key] || 0,
                            })}
                        >
                            <span>{i + 1}</span>
                            {days[key] > 0 && <i />}
                        </button>
                    );
                })}
            </div>
            <div className="calendar-legend">
                <span>
                    <i />
                    {t("Has check-ins")}
                </span>
                <span className="legend-meeting">
                    <b />
                    {t("Meeting")}
                </span>
                <button
                    className="text-button"
                    onClick={() => {
                        setDate(today());
                        setMonth(today().slice(0, 7));
                    }}
                >
                    {t("Today")}
                </button>
            </div>
        </section>
    );
}
function Attendance({
    data,
    date,
    setDate,
    month,
    setMonth,
    scan,
    search,
    setSearch,
    award,
    remark,
    history,
    api,
    reload,
    reviewAbsence,
    openRequests,
}) {
    const [tab, setTab] = useState("present");
    const absences = data.absences || [],
        pendingAbsences = data.pending_absences || [],
        excusedCount = absences.filter((a) => a.status === "excused").length;
    const rows = (data.rows || []).filter((m) =>
        (m.name + " " + m.email + " " + m.phone)
            .toLowerCase()
            .includes(search.toLowerCase()),
    );
    const [leaving, setLeaving] = useState(null);
    /** Records the exit time of a person who checked in today. */
    async function checkOut(person, undo = false) {
        setLeaving(person.id);
        try {
            await api("admin/attendance/" + person.id + "/checkout", {
                method: undo ? "DELETE" : "POST",
            });
            await reload();
        } catch (e) {
            window.alert(e.message);
        } finally {
            setLeaving(null);
        }
    }
    const [exportMenu, setExportMenu] = useState(false);
    function exportPdf(kind) {
        setExportMenu(false);
        const opened = printAttendanceList(kind, {
            date,
            rows: data.rows || [],
            absences,
            dir: document.documentElement.dir || "ltr",
            lang: document.documentElement.lang || "fr",
        });
        if (!opened) window.alert(t("Allow pop-ups to export the list."));
    }
    return (
        <>
            <div className="stats-grid">
                <Stat
                    icon={UserRoundCheck}
                    label={t("Checked in today")}
                    value={data.today ?? "—"}
                    note={t("Out of {count} active members", {
                        count: data.members ?? "—",
                    })}
                    tone="green"
                />
                <Stat
                    icon={Users}
                    label={t("Active members")}
                    value={data.members ?? "—"}
                    note={t("Can check in")}
                    tone="purple"
                />
                <Stat
                    icon={CalendarDays}
                    label={t("Visits this month")}
                    value={Object.values(data.days || {}).reduce(
                        (a, b) => a + Number(b),
                        0,
                    )}
                    note={dateLabel(month + "-01", {
                        day: undefined,
                        month: "long",
                        year: "numeric",
                    })}
                    tone="orange"
                />
                <Stat
                    icon={Ticket}
                    label={t("Pending requests")}
                    value={data.pending ?? "—"}
                    note={t("Waiting for approval")}
                    tone="blue"
                    onClick={openRequests}
                />
            </div>
            <div className="attendance-layout">
                <div className="calendar-column">
                    <Calendar
                        {...{ date, setDate, month, setMonth }}
                        days={data.days || {}}
                        meetings={data.meetings || {}}
                    />
                </div>
                <section className="panel attendance-panel">
                    <div className="attendance-top day-header">
                        <div>
                            <h2>{dateLabel(date, { weekday: "long" })}</h2>
                            <ul className="day-summary">
                                <li className="is-present">
                                    <b>{data.rows?.length || 0}</b>
                                    {t("present")}
                                </li>
                                <li className="is-absent">
                                    <b>{absences.length}</b>
                                    {t("absent")}
                                </li>
                                {excusedCount > 0 && (
                                    <li className="is-excused">
                                        <b>{excusedCount}</b>
                                        {t("justified")}
                                    </li>
                                )}
                            </ul>
                        </div>
                        <div className="export-menu">
                            <button
                                className="button secondary small"
                                aria-haspopup="menu"
                                aria-expanded={exportMenu}
                                onClick={() => setExportMenu(!exportMenu)}
                                disabled={!rows.length && !absences.length}
                            >
                                <Download size={15} />
                                {t("Export PDF")}
                            </button>
                            {exportMenu && (
                                <div className="export-options" role="menu">
                                    <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => exportPdf("present")}
                                    >
                                        {t("Present members")}
                                        <span className="count-pill">
                                            {(data.rows || []).length}
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => exportPdf("absent")}
                                    >
                                        {t("Absent members")}
                                        <span className="count-pill">
                                            {absences.length}
                                        </span>
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                    <MeetingBar
                        api={api}
                        date={date}
                        meeting={data.meeting}
                        onChange={reload}
                        today={today()}
                    />
                    <div
                        className="attendance-tabs"
                        role="tablist"
                        aria-label={t("Attendance lists")}
                    >
                        {[
                            [
                                "present",
                                t("Present members"),
                                data.rows?.length || 0,
                            ],
                            ["absent", t("Absent members"), absences.length],
                            ["pending", t("To review"), pendingAbsences.length],
                        ].map(([key, label, count]) => (
                            <button
                                key={key}
                                role="tab"
                                aria-selected={tab === key}
                                className={
                                    key === "pending" && count > 0
                                        ? "has-pending"
                                        : ""
                                }
                                onClick={() => setTab(key)}
                            >
                                {label}
                                <span className="count-pill">{count}</span>
                            </button>
                        ))}
                    </div>
                    {tab === "absent" && (
                        <AbsenceList
                            absences={absences}
                            review={reviewAbsence}
                            empty={
                                data.meeting?.closed_at
                                    ? t("Everyone came to this meeting.")
                                    : t(
                                          "Absences appear here when the meeting is closed.",
                                      )
                            }
                        />
                    )}
                    {tab === "pending" && (
                        <AbsenceList
                            absences={pendingAbsences}
                            review={reviewAbsence}
                            showDay
                            empty={t("No justification waiting for review.")}
                        />
                    )}
                    {tab === "present" && (
                        <>
                            <div className="table-tools">
                                <div className="search-field">
                                    <Search size={17} />
                                    <input
                                        aria-label={t("Search check-ins")}
                                        placeholder={t(
                                            "Search by name, email or phone…",
                                        )}
                                        value={search}
                                        onChange={(e) =>
                                            setSearch(e.target.value)
                                        }
                                    />
                                </div>
                                <span className="badge green">
                                    <span className="live-dot" />
                                    {t("Checked in")}
                                </span>
                            </div>
                            {rows.length ? (
                                <div className="table-scroll">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>{t("MEMBER")}</th>
                                                <th>{t("CHECK-IN TIME")}</th>
                                                <th>{t("EXIT TIME")}</th>
                                                <th>{t("STATUS")}</th>
                                                <th>{t("Stars")}</th>
                                                <th>{t("Actions")}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {rows.map((r) => (
                                                <tr key={r.id}>
                                                    <td>
                                                        <div className="person-cell">
                                                            <Avatar user={r} />
                                                            <div>
                                                                <strong>
                                                                    {r.name}
                                                                </strong>
                                                                <small>
                                                                    <bdi dir="ltr">
                                                                        {
                                                                            r.email
                                                                        }
                                                                    </bdi>
                                                                </small>
                                                                <span
                                                                    className={
                                                                        "badge role-" +
                                                                        r.role
                                                                    }
                                                                >
                                                                    {t(r.role)}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span className="inline muted">
                                                            <Clock3 size={14} />
                                                            {timeLabel(
                                                                r.checked_in_at,
                                                            )}
                                                        </span>
                                                        {r.late_minutes > 0 && (
                                                            <span className="badge late">
                                                                {t(
                                                                    "Late {minutes} min",
                                                                    {
                                                                        minutes:
                                                                            r.late_minutes,
                                                                    },
                                                                )}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td>
                                                        {r.checked_out_at ? (
                                                            <span className="inline muted">
                                                                <LogOut
                                                                    size={14}
                                                                />
                                                                {timeLabel(
                                                                    r.checked_out_at,
                                                                )}
                                                                <small className="stay">
                                                                    {stayLabel(
                                                                        r.checked_in_at,
                                                                        r.checked_out_at,
                                                                    )}
                                                                </small>
                                                                {date ===
                                                                    today() && (
                                                                    <button
                                                                        type="button"
                                                                        className="text-button"
                                                                        disabled={
                                                                            leaving ===
                                                                            r.id
                                                                        }
                                                                        onClick={() =>
                                                                            checkOut(
                                                                                r,
                                                                                true,
                                                                            )
                                                                        }
                                                                    >
                                                                        {t(
                                                                            "Undo",
                                                                        )}
                                                                    </button>
                                                                )}
                                                            </span>
                                                        ) : date === today() ? (
                                                            <button
                                                                type="button"
                                                                className="button secondary small"
                                                                disabled={
                                                                    leaving ===
                                                                    r.id
                                                                }
                                                                onClick={() =>
                                                                    checkOut(r)
                                                                }
                                                            >
                                                                <LogOut
                                                                    size={15}
                                                                />
                                                                {t("Mark exit")}
                                                            </button>
                                                        ) : (
                                                            <span className="muted">
                                                                —
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td>
                                                        <span className="presence">
                                                            <CheckCircle2
                                                                size={15}
                                                            />
                                                            {t(
                                                                r.banned_at
                                                                    ? "Banned"
                                                                    : "Present",
                                                            )}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        {r.role ===
                                                            "member" && (
                                                            <>
                                                                <button
                                                                    className="text-button day-stars"
                                                                    onClick={() =>
                                                                        history(
                                                                            r,
                                                                        )
                                                                    }
                                                                >
                                                                    <Star
                                                                        size={
                                                                            14
                                                                        }
                                                                        aria-hidden="true"
                                                                    />
                                                                    {r.day_stars ||
                                                                        0}{" "}
                                                                    · +
                                                                    {r.day_points ||
                                                                        0}
                                                                </button>
                                                                <RemarkBadge
                                                                    member={r}
                                                                />
                                                            </>
                                                        )}
                                                    </td>
                                                    <td>
                                                        {r.role ===
                                                            "member" && (
                                                            <div className="community-actions">
                                                                <button
                                                                    className="button secondary small"
                                                                    disabled={Boolean(
                                                                        r.banned_at,
                                                                    )}
                                                                    onClick={() =>
                                                                        award(r)
                                                                    }
                                                                    aria-label={t(
                                                                        "Award a star",
                                                                    )}
                                                                    title={t(
                                                                        "Award a star",
                                                                    )}
                                                                >
                                                                    <Star
                                                                        size={
                                                                            17
                                                                        }
                                                                    />
                                                                </button>
                                                                <button
                                                                    className="button secondary small"
                                                                    disabled={Boolean(
                                                                        r.banned_at,
                                                                    )}
                                                                    onClick={() =>
                                                                        remark(
                                                                            r,
                                                                        )
                                                                    }
                                                                    aria-label={t(
                                                                        "Add a remark",
                                                                    )}
                                                                    title={t(
                                                                        "Add a remark",
                                                                    )}
                                                                >
                                                                    <MessageSquare
                                                                        size={
                                                                            16
                                                                        }
                                                                    />
                                                                </button>
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <Empty
                                    icon={CalendarDays}
                                    title={
                                        search
                                            ? t("No members found")
                                            : t("No check-ins yet for this day")
                                    }
                                >
                                    {search
                                        ? t("Try another name or email.")
                                        : t(
                                              "Scan a member’s QR code and their check-in will appear here.",
                                          )}
                                </Empty>
                            )}
                        </>
                    )}
                    <div className="table-footer">
                        <span>{t("Club time · Africa/Casablanca")}</span>
                    </div>
                </section>
            </div>
        </>
    );
}
function Stat({ icon: Icon, label, value, note, tone, onClick }) {
    const Tag = onClick ? "button" : "div";
    return (
        <Tag
            className={"stat" + (onClick ? " is-link" : "")}
            onClick={onClick}
            type={onClick ? "button" : undefined}
        >
            <div className="stat-top">
                <span>{label}</span>
                <span className={"stat-icon " + tone}>
                    <Icon size={19} />
                </span>
            </div>
            {value === "—" || value == null ? (
                <strong
                    className="stat-loading"
                    role="status"
                    aria-label={t("Loading…")}
                />
            ) : (
                <strong>{value}</strong>
            )}
            <small>{note}</small>
        </Tag>
    );
}
function Members({
    members,
    requests,
    edit,
    scan,
    refuse,
    approveMany,
    refuseMany,
    resend,
    busy,
}) {
    const [query, setQuery] = useState(""),
        [suspendedList, setSuspendedList] = useState(false),
        [selected, setSelected] = useState([]);
    const accounts = members.filter(
        (m) => !["pending", "rejected"].includes(m.status),
    );
    const suspendedCount = accounts.filter(
        (m) => m.status === "suspended",
    ).length;
    const filtered = members.filter(
        (m) =>
            (requests
                ? m.status === "pending"
                : !["pending", "rejected"].includes(m.status) &&
                  (m.status === "suspended") === suspendedList) &&
            (m.name + " " + m.email + " " + m.phone)
                .toLowerCase()
                .includes(query.toLowerCase()),
    );
    const chosen = filtered.filter((m) => selected.includes(m.id));
    const allChosen = filtered.length > 0 && chosen.length === filtered.length;
    const toggle = (id) =>
        setSelected((list) =>
            list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
        );
    const weekAgo = Date.now() - 7 * 86400000;
    const recentlyApproved = requests
        ? members
              .filter(
                  (m) =>
                      m.status === "active" &&
                      m.approved_at &&
                      new Date(m.approved_at).getTime() > weekAgo,
              )
              .sort((x, y) => new Date(y.approved_at) - new Date(x.approved_at))
        : [];
    return (
        <>
            <section className="panel">
                <div className="attendance-top">
                    <div>
                        <h2>
                            {requests
                                ? t("Membership requests")
                                : t("Your community")}{" "}
                            <span className="count-pill">
                                {filtered.length}
                            </span>
                        </h2>
                        <p>
                            {requests
                                ? t(
                                      "Approve a request to create the member's account with a first password, or refuse it.",
                                  )
                                : t("All member accounts and their status.")}
                        </p>
                    </div>
                    {requests && (
                        <button className="button primary" onClick={scan}>
                            <ScanLine size={18} />
                            {t("Scan ticket")}
                        </button>
                    )}
                </div>
                <div className="table-tools">
                    <div className="search-field">
                        <Search size={17} />
                        <input
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder={t("Search members…")}
                            aria-label={t("Search members")}
                        />
                    </div>
                    {!requests && (
                        <div
                            className="role-filter"
                            role="group"
                            aria-label={t("Filter account status")}
                        >
                            <button
                                aria-pressed={!suspendedList}
                                onClick={() => setSuspendedList(false)}
                            >
                                {t("Members")}
                                <span>{accounts.length - suspendedCount}</span>
                            </button>
                            <button
                                aria-pressed={suspendedList}
                                onClick={() => setSuspendedList(true)}
                            >
                                {t("Suspended")}
                                <span>{suspendedCount}</span>
                            </button>
                        </div>
                    )}
                </div>
                {requests && filtered.length > 0 && (
                    <div className="bulk-bar">
                        <label className="bulk-all">
                            <input
                                type="checkbox"
                                checked={allChosen}
                                onChange={() =>
                                    setSelected(
                                        allChosen
                                            ? []
                                            : filtered.map((m) => m.id),
                                    )
                                }
                            />
                            {chosen.length
                                ? t("{count} selected", {
                                      count: chosen.length,
                                  })
                                : t("Select all")}
                        </label>
                        {chosen.length > 0 && (
                            <div className="bulk-actions">
                                <button
                                    className="button destructive small"
                                    disabled={busy}
                                    onClick={() => refuseMany(chosen)}
                                >
                                    {t("Refuse selected")}
                                </button>
                                <button
                                    className="button primary small"
                                    disabled={busy}
                                    onClick={() => {
                                        approveMany(chosen);
                                        setSelected([]);
                                    }}
                                >
                                    {t("Approve selected")}
                                </button>
                            </div>
                        )}
                    </div>
                )}
                {filtered.length ? (
                    <div className="table-scroll">
                        <table className="members-table">
                            <thead>
                                <tr>
                                    <th>{t("MEMBER")}</th>
                                    <th>{t("PHONE")}</th>
                                    <th>{t("JOINED")}</th>
                                    <th>{t("STATUS")}</th>
                                    <th />
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map((m) => (
                                    <tr key={m.id}>
                                        <td>
                                            <div className="person-cell">
                                                {requests && (
                                                    <input
                                                        type="checkbox"
                                                        className="row-check"
                                                        aria-label={m.name}
                                                        checked={selected.includes(
                                                            m.id,
                                                        )}
                                                        onChange={() =>
                                                            toggle(m.id)
                                                        }
                                                    />
                                                )}
                                                <Avatar user={m} />
                                                <div>
                                                    <strong>{m.name}</strong>
                                                    <small>
                                                        <bdi dir="ltr">
                                                            {m.email}
                                                        </bdi>
                                                    </small>
                                                </div>
                                            </div>
                                        </td>
                                        <td
                                            className="nowrap"
                                            data-label={t("PHONE")}
                                        >
                                            <bdi dir="ltr">{m.phone}</bdi>
                                        </td>
                                        <td
                                            className="nowrap"
                                            data-label={t("JOINED")}
                                        >
                                            {dateLabel(m.created_at)}
                                        </td>
                                        <td>
                                            <span
                                                className={
                                                    "badge " +
                                                    (m.status === "active"
                                                        ? "green"
                                                        : "amber")
                                                }
                                            >
                                                {t(m.status)}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="row-actions">
                                                {requests && (
                                                    <button
                                                        className="button destructive small"
                                                        onClick={() =>
                                                            refuse(m)
                                                        }
                                                    >
                                                        {t("Refuse")}
                                                    </button>
                                                )}
                                                <button
                                                    className={
                                                        "button small " +
                                                        (requests
                                                            ? "primary"
                                                            : "secondary")
                                                    }
                                                    onClick={() => edit(m)}
                                                >
                                                    {requests
                                                        ? t("Approve")
                                                        : t("Manage")}
                                                    <ArrowUpRight size={14} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <Empty
                        icon={requests ? Ticket : Users}
                        title={
                            query
                                ? t("No matching members")
                                : requests
                                  ? t("You’re all caught up")
                                  : t("No members yet")
                        }
                    >
                        {requests
                            ? t("New registration tickets will appear here.")
                            : t("Approved members will appear in this space.")}
                    </Empty>
                )}
            </section>
            {recentlyApproved.length > 0 && (
                <section className="panel recent-approvals">
                    <h2>
                        {t("Recently approved")}{" "}
                        <span className="count-pill">
                            {recentlyApproved.length}
                        </span>
                    </h2>
                    <p>{t("Approved in the last 7 days.")}</p>
                    <ul>
                        {recentlyApproved.map((m) => (
                            <li key={m.id}>
                                <Avatar user={m} />
                                <div>
                                    <strong>{m.name}</strong>
                                    <small>
                                        {dateLabel(m.approved_at)} ·{" "}
                                        {m.password_changed_at
                                            ? t("Chose their own password")
                                            : t(
                                                  "Has not signed in with a new password yet",
                                              )}
                                    </small>
                                </div>
                                {!m.password_changed_at && (
                                    <button
                                        className="button secondary small"
                                        disabled={busy}
                                        onClick={() => resend(m)}
                                    >
                                        <Send size={14} />
                                        {t("Resend login")}
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </>
    );
}
/** An event without a date is announced as "coming soon" and has not started. */
const hasStarted = (event) =>
    Boolean(event.starts_at) && new Date(event.starts_at) <= new Date();
function Countdown({ date }) {
    const [now, setNow] = useState(Date.now());
    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 60000);
        return () => clearInterval(id);
    }, []);
    if (!date)
        return (
            <span className="countdown is-soon">
                <Clock3 size={13} />
                {t("Date coming soon")}
            </span>
        );
    const diff = new Date(date) - now;
    if (diff <= 0)
        return <span className="countdown">{t("Event started")}</span>;
    const days = Math.floor(diff / 86400000),
        hours = Math.floor(diff / 3600000) % 24,
        minutes = Math.floor(diff / 60000) % 60;
    return (
        <span className="countdown">
            <Clock3 size={13} />
            {t("{days}d {hours}h {minutes}m to go", { days, hours, minutes })}
        </span>
    );
}
function Events({ events, admin, edit, remove, book }) {
    const locale = useLocale();
    const [filter, setFilter] = useState("upcoming");
    /** Coming from a public event page: scroll to that event once and highlight it. */
    useEffect(() => {
        let id = null;
        try {
            id = localStorage.getItem("club-next-event");
            localStorage.removeItem("club-next-event");
        } catch {
            /* The shortcut is optional. */
        }
        if (!id) return;
        setFilter("all");
        const timer = setTimeout(() => {
            const card = document.getElementById("event-" + id);
            card?.scrollIntoView({ block: "center", behavior: "smooth" });
            card?.classList.add("is-highlighted");
        }, 400);
        return () => clearTimeout(timer);
    }, []);
    const visible = events.filter(
        (e) =>
            filter === "all" ||
            (filter === "upcoming" ? !hasStarted(e) : e.booked),
    );
    return (
        <>
            <div className="section-toolbar">
                <div className="tabs">
                    <button
                        className={filter === "upcoming" ? "active" : ""}
                        onClick={() => setFilter("upcoming")}
                    >
                        {t("Upcoming")}
                    </button>
                    {!admin && (
                        <button
                            className={filter === "booked" ? "active" : ""}
                            onClick={() => setFilter("booked")}
                        >
                            {t("My reservations")}
                        </button>
                    )}
                    <button
                        className={filter === "all" ? "active" : ""}
                        onClick={() => setFilter("all")}
                    >
                        {t("All events")}
                    </button>
                </div>
                <span className="muted">
                    {t("{count} events", { count: visible.length })}
                </span>
            </div>
            {visible.length ? (
                <div className="events-grid">
                    {visible.map((e, i) => (
                        <article
                            className="event-card"
                            key={e.id}
                            id={"event-" + e.id}
                        >
                            <div className="event-cover">
                                {e.cover ? (
                                    <img
                                        src={"/storage/" + e.cover}
                                        alt={eventText(e, locale).title}
                                    />
                                ) : (
                                    <img
                                        className="event-cover-logo"
                                        src="/images/club/club-logo.webp"
                                        alt=""
                                    />
                                )}
                                {e.starts_at ? (
                                    <div className="event-date">
                                        <strong>
                                            {new Date(e.starts_at).getDate()}
                                        </strong>
                                        <span>
                                            {new Date(
                                                e.starts_at,
                                            ).toLocaleDateString(localeTag(), {
                                                month: "short",
                                            })}
                                        </span>
                                    </div>
                                ) : (
                                    <div className="event-date is-soon">
                                        <span>{t("Soon")}</span>
                                    </div>
                                )}
                                <span className="event-audience">
                                    {admin && e.recipients?.length
                                        ? t("Invitation only")
                                        : t("Open to all members")}
                                </span>
                            </div>
                            <div className="event-body">
                                <Countdown date={e.starts_at} />
                                <h2>{eventText(e, locale).title}</h2>
                                <div className="event-meta">
                                    <span>
                                        <Clock3 size={14} />
                                        {e.starts_at
                                            ? `${dateLabel(e.starts_at)} · ${timeLabel(e.starts_at)}`
                                            : t("Date coming soon")}
                                    </span>
                                    {e.location && (
                                        <span>
                                            <MapPin size={14} />
                                            {e.location}
                                        </span>
                                    )}
                                </div>
                                <p className="event-description">
                                    {eventText(e, locale).description}
                                </p>
                                {e.capacity ? (
                                    <div className="capacity">
                                        <div>
                                            <span>
                                                <Users size={14} />
                                                {t(
                                                    "{count} / {capacity} going",
                                                    {
                                                        count: e.bookings_count,
                                                        capacity: e.capacity,
                                                    },
                                                )}
                                            </span>
                                            <strong>
                                                {t("{count} places left", {
                                                    count: Math.max(
                                                        0,
                                                        e.capacity -
                                                            e.bookings_count,
                                                    ),
                                                })}
                                            </strong>
                                        </div>
                                        <div className="progress">
                                            <span
                                                style={{
                                                    width:
                                                        Math.min(
                                                            100,
                                                            (e.bookings_count /
                                                                e.capacity) *
                                                                100,
                                                        ) + "%",
                                                }}
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <p className="unlimited">
                                        <Users size={15} />
                                        {t("No limit · {count} going", {
                                            count: e.bookings_count,
                                        })}
                                    </p>
                                )}
                                <div className="event-actions">
                                    {admin ? (
                                        <>
                                            <button
                                                className="button secondary"
                                                onClick={() => edit(e)}
                                            >
                                                <Edit3 size={16} />
                                                {t("Edit event")}
                                            </button>
                                            <button
                                                className="icon-button danger"
                                                onClick={() => remove(e)}
                                                aria-label={t(
                                                    "Delete {title}",
                                                    {
                                                        title: eventText(
                                                            e,
                                                            locale,
                                                        ).title,
                                                    },
                                                )}
                                            >
                                                <Trash2 size={17} />
                                            </button>
                                        </>
                                    ) : (
                                        <button
                                            className={
                                                "button full " +
                                                (e.booked
                                                    ? "secondary"
                                                    : "primary")
                                            }
                                            disabled={
                                                hasStarted(e) ||
                                                (!e.booked &&
                                                    e.capacity &&
                                                    e.bookings_count >=
                                                        e.capacity)
                                            }
                                            onClick={() => book(e)}
                                        >
                                            {e.booked
                                                ? t("Cancel reservation")
                                                : hasStarted(e)
                                                  ? t("Event started")
                                                  : e.capacity &&
                                                      e.bookings_count >=
                                                          e.capacity
                                                    ? t("Fully booked")
                                                    : t("Count me in")}
                                            {e.booked ? (
                                                <Check size={17} />
                                            ) : (
                                                <ArrowUpRight size={17} />
                                            )}
                                        </button>
                                    )}
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            ) : (
                <div className="panel">
                    <Empty icon={CalendarDays} title={t("No events yet")}>
                        {admin
                            ? t(
                                  "Create the first event; members will be notified.",
                              )
                            : t(
                                  "New events will appear here, and you will get a notification.",
                              )}
                    </Empty>
                </div>
            )}
        </>
    );
}
function Profile({ api, session, showTicket, liveTick }) {
    const u = session.user;
    return (
        <>
            <div className="member-hero">
                <div>
                    <h1>
                        {t("Hello,")} {u.name.split(" ")[0]}
                    </h1>
                    <p>
                        {t(
                            "Show your pass at the entrance so your visit is recorded.",
                        )}
                    </p>
                    <button className="button" onClick={showTicket}>
                        <QrCode size={18} />
                        {t("Show my membership pass")}
                    </button>
                </div>
                <div className="hero-member-card">
                    <img
                        className="space-small-logo"
                        src="/images/club/club-logo.webp"
                        alt="Club Élite des Jeunes"
                    />
                    <Avatar user={u} large />
                    <strong dir="auto">{u.name}</strong>
                    <span className="mini-card-status">
                        <span className="live-dot" />
                        {t(u.banned_at ? "Banned" : "Active member")}
                    </span>
                    <div className="mini-card-bottom">
                        <span>{t("Membership pass")}</span>
                        <QrCode size={25} />
                    </div>
                </div>
            </div>
            <VisitCalendar
                visits={session.visits}
                api={api}
                liveTick={liveTick}
            />
        </>
    );
}

function App() {
    const locale = useLocale();
    const publicLabel = (key) => siteText(locale, key);
    const [session, setSession] = useState(null),
        [ready, setReady] = useState(false),
        [page, setPage] = useState("attendance"),
        [attendance, setAttendance] = useState({}),
        [members, setMembers] = useState([]),
        [norms, setNorms] = useState([]),
        [events, setEvents] = useState([]),
        [date, setDate] = useState(today()),
        [month, setMonth] = useState(today().slice(0, 7)),
        [search, setSearch] = useState(""),
        [modal, setModal] = useState(null),
        [toast, setToast] = useState(null),
        [loadError, setLoadError] = useState(""),
        [loading, setLoading] = useState(false),
        [dataFor, setDataFor] = useState(null),
        [install, setInstall] = useState(null),
        [working, setWorking] = useState(false),
        [liveTick, setLiveTick] = useState(0),
        [passwordFocus, setPasswordFocus] = useState(0),
        [moreOpen, setMoreOpen] = useState(false);
    const admin = ["admin", "super_admin"].includes(session?.user.role);
    const superAdmin = session?.user.role === "super_admin";
    const operator =
        ["admin", "super_admin", "staff"].includes(session?.user.role) &&
        !session?.user.banned_at;
    const feed = useNotifications(api, Boolean(session));
    /**
     * The pages a user may open, used for links such as ?page=requests in notifications.
     */
    function pagesFor(user) {
        const isOperator =
            ["admin", "super_admin", "staff"].includes(user.role) &&
            !user.banned_at;
        const isAdmin =
            isOperator && ["admin", "super_admin"].includes(user.role);
        if (!isOperator) return ["profile", "complaints", "events", "account"];
        return [
            "attendance",
            "kiosk",
            "events",
            "members",
            "complaints",
            ...(isAdmin
                ? ["requests", "users", "norms", "finance", "site"]
                : []),
            "account",
        ];
    }
    function startPage(user) {
        let requested = new URLSearchParams(location.search).get("page");
        try {
            if (localStorage.getItem("club-next-event")) requested = "events";
        } catch {
            /* The shortcut is optional. */
        }
        const pages = pagesFor(user);
        return pages.includes(requested) ? requested : pages[0];
    }
    async function signOut() {
        await forgetDevice(api);
        await api("logout", { method: "POST" });
        location.href = "/space";
    }
    function notify(message) {
        setToast(message);
    }
    useEffect(() => {
        if (!toast) return;
        const id = setTimeout(() => setToast(null), 6000);
        return () => clearTimeout(id);
    }, [toast]);
    useEffect(() => {
        api("me")
            .then((s) => {
                setSession(s);
                setPage(startPage(s.user));
            })
            .catch(() => {})
            .finally(() => setReady(true));
        const capture = (e) => {
            e.preventDefault();
            setInstall(e);
        };
        window.addEventListener("beforeinstallprompt", capture);
        return () => window.removeEventListener("beforeinstallprompt", capture);
    }, []);
    /**
     * Keeps the open page in the address (?page=members) so a refresh stays on it and the
     * browser's back and forward buttons move between pages.
     */
    useEffect(() => {
        if (!session) return;
        const url = new URL(location.href);
        const current = url.searchParams.get("page");
        if (current === page) return;
        url.searchParams.set("page", page);
        history[current ? "pushState" : "replaceState"](null, "", url);
    }, [page, session]);
    useEffect(() => {
        if (!session) return;
        const follow = () => {
            const requested = new URLSearchParams(location.search).get("page");
            const pages = pagesFor(session.user);
            setPage(pages.includes(requested) ? requested : pages[0]);
        };
        window.addEventListener("popstate", follow);
        return () => window.removeEventListener("popstate", follow);
    }, [session]);
    /**
     * Reloads the page data. A silent refresh (live updates) keeps the screen as it is
     * and ignores a temporary network error instead of showing it.
     */
    async function refresh({ silent = false } = {}) {
        if (!silent) {
            setLoading(true);
            setLoadError("");
        }
        try {
            const [ev, ...rest] = await Promise.all([
                api("events"),
                ...(operator
                    ? [
                          api("admin/users"),
                          api("admin/norms"),
                          api(`admin/attendance?date=${date}&month=${month}`),
                      ]
                    : [api("me")]),
            ]);
            setEvents(ev);
            if (operator) {
                setMembers(rest[0]);
                setNorms(rest[1]);
                setAttendance(rest[2]);
            } else setSession(rest[0]);
        } catch (e) {
            if (!silent) setLoadError(e.message);
        } finally {
            setDataFor(session?.user.id ?? null);
            if (!silent) setLoading(false);
        }
    }
    useEffect(() => {
        if (session) refresh();
    }, [session?.user.id, session?.user.role, date, month, page]);
    // Live refresh: new data appears without reloading, every 30 seconds while the app is
    // visible, as soon as it becomes visible again, and when a push message arrives.
    useEffect(() => {
        if (!session) return;
        const tick = () => {
            if (document.visibilityState !== "visible") return;
            refresh({ silent: true });
            feed.reload();
            setLiveTick((value) => value + 1);
        };
        const id = setInterval(tick, 30000);
        const onVisible = () => {
            if (document.visibilityState === "visible") tick();
        };
        const onPush = (event) => {
            if (event.data?.type === "club-push") tick();
        };
        document.addEventListener("visibilitychange", onVisible);
        navigator.serviceWorker?.addEventListener("message", onPush);
        return () => {
            clearInterval(id);
            document.removeEventListener("visibilitychange", onVisible);
            navigator.serviceWorker?.removeEventListener("message", onPush);
        };
    }, [session?.user.id, session?.user.role, date, month, page, feed.reload]);
    async function action(fn) {
        if (working) return;
        setWorking(true);
        try {
            await fn();
        } catch (e) {
            notify(e.message);
        } finally {
            setWorking(false);
        }
    }
    function saved(message) {
        setModal(null);
        notify(message);
        refresh();
    }
    /** Approves several requests in a row; a generated password is made for each. */
    function approveMany(list) {
        return action(async () => {
            const done = [];
            for (const member of list) {
                try {
                    const result = await api("admin/users/" + member.id, {
                        method: "PATCH",
                        body: { status: "active" },
                    });
                    done.push({
                        member: { ...member, ...result },
                        password: result.temporary_password,
                    });
                } catch (e) {
                    notify(e.message);
                }
            }
            if (done.length) setModal({ type: "credentials-many", done });
            refresh({ silent: true });
        });
    }
    /* A request is not a member until it is approved: pending and refused people are not listed. */
    const people = members.filter(
        (m) => !["pending", "rejected"].includes(m.status),
    );
    const showSkeleton =
        Boolean(session) &&
        dataFor !== session.user.id &&
        [
            "attendance",
            "events",
            "users",
            "members",
            "norms",
            "profile",
        ].includes(page);
    if (!ready)
        return (
            <div className="loading-page">
                <Brand />
                <p>{t("Loading…")}</p>
            </div>
        );
    if (!session)
        return (
            <AuthFlow
                api={api}
                Brand={Brand}
                TicketCard={TicketCard}
                onLogin={(s) => {
                    setSession(s);
                    setPage(startPage(s.user));
                }}
            />
        );
    const nav = operator
        ? [
              ["attendance", t("Attendance"), LayoutDashboard],
              ["kiosk", t("Check-in station"), ScanLine],
              ...(admin ? [["requests", t("Account requests"), Ticket]] : []),
              ["events", t("Events"), CalendarDays],
              ["members", t("Members"), Users],
              ...(admin
                  ? [
                        ["users", t("Users"), ShieldCheck],
                        ["norms", t("Norms"), Star],
                        ["finance", t("Finance"), Wallet],
                        ["site", publicLabel("Public website"), Globe2],
                    ]
                  : []),
              ["complaints", t("Feedback"), MessageSquare],
              ["account", t("My profile"), UserCog],
          ]
        : [
              ["profile", t("My space"), UserRound],
              ["complaints", t("Feedback"), MessageSquare],
              ["events", t("Events"), CalendarDays],
              ["account", t("My profile"), UserCog],
          ];
    const pendingRequests = members.filter(
        (m) => m.status === "pending",
    ).length;
    /* A phone fits five tabs: the rest wait under "More". */
    const mainNav = nav.length > 5 ? nav.slice(0, 4) : nav;
    const overflowNav = nav.length > 5 ? nav.slice(4) : [];
    const titles = {
        site: [
            publicLabel("Public website"),
            publicLabel(
                "Manage the club information and the team shown on your public website.",
            ),
        ],
        users: [
            t("Users"),
            t("Manage member, staff and administrator access."),
        ],
        norms: [
            t("Norms"),
            t("The actions members earn stars for, and their points."),
        ],
        finance: [
            t("Finance"),
            t("Subscriptions received and the club's expenses."),
        ],
        complaints: [
            t("Feedback"),
            t(
                "Questions and complaints sent to the administration, with replies.",
            ),
        ],
        attendance: [t("Attendance"), t("Who checked in, day by day.")],
        kiosk: [
            t("Check-in station"),
            t("A full-screen page for the entrance computer."),
        ],
        requests: [
            t("Account requests"),
            t("New membership requests waiting for approval."),
        ],
        events: [t("Events"), t("Upcoming and past club events.")],
        members: [
            t("Members"),
            t("Members ranked by the points they have earned."),
        ],
        profile: [t("My space"), t("Your pass, your visits and your stars.")],
        account: [
            t("My profile"),
            t("Your photo, your contact details and your password."),
        ],
    };
    return (
        <div className="app-shell">
            <a className="skip-link" href="#space-main">
                {t("Skip to content")}
            </a>
            <aside className="sidebar">
                <Brand />
                <span className="nav-label">{t("WORKSPACE")}</span>
                <nav>
                    {nav.map(([id, label, Icon]) => (
                        <button
                            key={id}
                            className={page === id ? "active" : ""}
                            onClick={() => setPage(id)}
                        >
                            <Icon size={19} />
                            <span>{label}</span>
                            {id === "requests" &&
                                members.filter((m) => m.status === "pending")
                                    .length > 0 && (
                                    <b>
                                        {
                                            members.filter(
                                                (m) => m.status === "pending",
                                            ).length
                                        }
                                    </b>
                                )}
                        </button>
                    ))}
                </nav>
                <div className="sidebar-bottom">
                    <button
                        className="sidebar-user"
                        onClick={() => action(signOut)}
                    >
                        <Avatar user={session.user} />
                        <span>
                            <strong>{session.user.name}</strong>
                            <small>{t(session.user.role)}</small>
                        </span>
                        <LogOut size={17} />
                    </button>
                </div>
            </aside>
            <div className="main-shell">
                <header className="topbar">
                    <div className="topbar-actions">
                        <a
                            className="site-back-link"
                            href={"/?lang=" + locale}
                            aria-label={publicLabel("View website")}
                        >
                            <Globe2 size={18} />
                            {publicLabel("View website")}
                        </a>
                        {!session.user.password_changed_at && (
                            <button
                                className="key-button"
                                aria-label={t("Change my password")}
                                title={t("Change my password")}
                                onClick={() => {
                                    setPage("account");
                                    setPasswordFocus((value) => value + 1);
                                }}
                            >
                                <KeyRound size={17} aria-hidden="true" />
                                {t("Change my password")}
                            </button>
                        )}
                        <LanguageSwitcher />
                        <span className="today-label">
                            {dateLabel(today(), {
                                weekday: "short",
                                year: "numeric",
                            })}
                        </span>
                        {operator && (
                            <button
                                className="icon-button"
                                aria-label={t("My QR code")}
                                onClick={() => setModal({ type: "ticket" })}
                            >
                                <Ticket size={20} />
                            </button>
                        )}
                        <button
                            className="icon-button"
                            aria-label={operator ? t("Scan") : t("My QR code")}
                            onClick={() =>
                                setModal(
                                    operator
                                        ? { type: "scan", mode: "attendance" }
                                        : { type: "ticket" },
                                )
                            }
                        >
                            <QrCode size={20} />
                        </button>
                        <button
                            className="icon-button notification-button"
                            aria-label={
                                feed.unread > 0
                                    ? t("Notifications ({count} unread)", {
                                          count: feed.unread,
                                      })
                                    : t("Notifications")
                            }
                            onClick={() => setModal({ type: "notifications" })}
                        >
                            <Bell size={20} />
                            {feed.unread > 0 && (
                                <i aria-hidden="true">
                                    {feed.unread > 9 ? "9+" : feed.unread}
                                </i>
                            )}
                        </button>
                        <span className="topbar-divider" />
                        <button
                            className="topbar-profile"
                            aria-label={t("My profile")}
                            onClick={() => setPage("account")}
                        >
                            <Avatar user={session.user} />
                            <span className="topbar-name">
                                {session.user.name.split(" ")[0]}
                            </span>
                        </button>
                        <button
                            className="icon-button mobile-logout"
                            aria-label={t("Sign out")}
                            onClick={() => action(signOut)}
                        >
                            <LogOut size={18} />
                        </button>
                    </div>
                </header>
                <main className="main-content" id="space-main" tabIndex={-1}>
                    <PushPrompt api={api} pushKey={feed.push_key} />
                    <div className="page-heading">
                        <div>
                            <h1>{titles[page][0]}</h1>
                            <p>{titles[page][1]}</p>
                        </div>
                        {page === "attendance" && (
                            <button
                                className="button primary"
                                onClick={() =>
                                    setModal({
                                        type: "scan",
                                        mode: "attendance",
                                    })
                                }
                            >
                                <ScanLine size={19} />
                                {t("Scan member")}
                            </button>
                        )}
                        {page === "events" && admin && (
                            <button
                                className="button primary"
                                onClick={() => setModal({ type: "event" })}
                            >
                                <Plus size={19} />
                                {t("Create event")}
                            </button>
                        )}
                    </div>
                    {loadError && (
                        <div className="error">
                            {t(loadError)}
                            <button className="text-button" onClick={refresh}>
                                {t("Try again")}
                            </button>
                        </div>
                    )}
                    {loading && (
                        <div
                            className="loading-bar"
                            role="status"
                            aria-label={t("Refreshing data")}
                        />
                    )}
                    {showSkeleton && (
                        <Skeleton
                            stats={page === "attendance"}
                            avatar={page !== "events"}
                        />
                    )}
                    <div className="page-body" hidden={showSkeleton}>
                        {page === "kiosk" && operator && (
                            <Kiosk
                                api={api}
                                today={today}
                                canExit={admin}
                                exit={() => setPage("attendance")}
                            />
                        )}
                        {page === "attendance" && (
                            <Attendance
                                data={{
                                    ...attendance,
                                    rows: (attendance.rows || []).map(
                                        (row) => ({
                                            ...row,
                                            ...members.find(
                                                (m) => m.id === row.id,
                                            ),
                                        }),
                                    ),
                                }}
                                award={(member) =>
                                    setModal({ type: "award", member })
                                }
                                remark={(member) =>
                                    setModal({ type: "remark", member })
                                }
                                history={(member) =>
                                    setModal({ type: "history", member })
                                }
                                api={api}
                                reload={() => refresh({ silent: true })}
                                reviewAbsence={(absence) =>
                                    setModal({ type: "absence", absence })
                                }
                                openRequests={() => setPage("requests")}
                                {...{
                                    date,
                                    setDate,
                                    month,
                                    setMonth,
                                    search,
                                    setSearch,
                                }}
                                scan={() =>
                                    setModal({
                                        type: "scan",
                                        mode: "attendance",
                                    })
                                }
                            />
                        )}{" "}
                        {page === "requests" && admin && (
                            <Members
                                members={members}
                                requests={page === "requests"}
                                refuse={(member) =>
                                    setModal({ type: "refuse", member })
                                }
                                refuseMany={(list) =>
                                    setModal({ type: "refuse-many", list })
                                }
                                approveMany={approveMany}
                                resend={(member) =>
                                    action(async () => {
                                        const result = await api(
                                            `admin/users/${member.id}/resend-login`,
                                            { method: "POST" },
                                        );
                                        setModal({
                                            type: "credentials",
                                            member: { ...member, ...result },
                                            password: result.temporary_password,
                                        });
                                        refresh({ silent: true });
                                    })
                                }
                                busy={working}
                                edit={(member) =>
                                    setModal({ type: "member", member })
                                }
                                scan={() =>
                                    setModal({
                                        type: "scan",
                                        mode: "activation",
                                    })
                                }
                            />
                        )}{" "}
                        {page === "site" && admin && (
                            <Suspense
                                fallback={
                                    <p className="muted">{t("Loading…")}</p>
                                }
                            >
                                <SiteManager {...{ api, Modal }} />
                            </Suspense>
                        )}
                        {page === "norms" && admin && (
                            <Norms {...{ api, norms, refresh }} />
                        )}
                        {page === "finance" && admin && (
                            <Suspense
                                fallback={
                                    <p className="muted">{t("Loading…")}</p>
                                }
                            >
                                <Finance {...{ api, Modal, liveTick }} />
                            </Suspense>
                        )}
                        {page === "users" && admin && (
                            <UsersPage
                                members={people}
                                viewer={session.user.role}
                                busy={working}
                                edit={(member) =>
                                    setModal({ type: "member", member })
                                }
                                changeRole={(member, role) =>
                                    role === "super_admin"
                                        ? setModal({
                                              type: "super-code",
                                              member,
                                          })
                                        : action(async () => {
                                              const changed = await api(
                                                  `admin/users/${member.id}/role`,
                                                  {
                                                      method: "PATCH",
                                                      body: { role },
                                                  },
                                              );
                                              if (
                                                  member.id === session.user.id
                                              ) {
                                                  setSession({
                                                      ...session,
                                                      user: changed,
                                                  });
                                                  setPage(
                                                      role === "member"
                                                          ? "profile"
                                                          : "attendance",
                                                  );
                                              }
                                              saved(t("Role updated."));
                                          })
                                }
                            />
                        )}
                        {page === "members" && operator && (
                            <Leaderboard
                                {...{ members: people, admin }}
                                busy={working}
                                history={(member) =>
                                    setModal({ type: "history", member })
                                }
                                profile={(member) =>
                                    setModal({ type: "member-card", member })
                                }
                                reactivate={(member) =>
                                    action(async () => {
                                        await api(
                                            `admin/users/${member.id}/reactivate`,
                                            { method: "POST" },
                                        );
                                        saved(
                                            t(
                                                "Member reactivated. Active remarks reset to zero.",
                                            ),
                                        );
                                    })
                                }
                            />
                        )}
                        {page === "complaints" && (
                            <Complaints
                                {...{ api, admin: operator, events, liveTick }}
                            />
                        )}
                        {page === "events" && (
                            <Events
                                {...{ events, admin }}
                                edit={(event) =>
                                    setModal({ type: "event", event })
                                }
                                remove={(event) =>
                                    setModal({ type: "delete", event })
                                }
                                book={(event) =>
                                    action(async () => {
                                        const result = await api(
                                            `events/${event.id}/book`,
                                            { method: "POST" },
                                        );
                                        notify(
                                            result.booked
                                                ? t(
                                                      "Place reserved. You will get a reminder the day before.",
                                                  )
                                                : t("Reservation cancelled."),
                                        );
                                        await refresh();
                                    })
                                }
                            />
                        )}{" "}
                        {page === "profile" && (
                            <>
                                <div className="community-actions">
                                    <button
                                        className="button secondary"
                                        onClick={() =>
                                            setModal({
                                                type: "history",
                                                member: session.user,
                                            })
                                        }
                                    >
                                        <Star size={18} />
                                        {t("My stars and remarks")}
                                    </button>
                                </div>
                                {session.user.banned_at && (
                                    <div className="ban-banner" role="alert">
                                        {t(
                                            "Your attendance is blocked after three remarks. You can send feedback and ask an administrator to reactivate your account.",
                                        )}
                                    </div>
                                )}
                            </>
                        )}
                        {page === "account" && (
                            <Account
                                api={api}
                                session={session}
                                focusPassword={passwordFocus}
                                notify={notify}
                                reloadNotifications={feed.reload}
                                onUser={(user) =>
                                    setSession((current) => ({
                                        ...current,
                                        user,
                                    }))
                                }
                            />
                        )}
                        {page === "profile" && (
                            <>
                                <Profile
                                    api={api}
                                    liveTick={liveTick}
                                    session={session}
                                    showTicket={() =>
                                        setModal({ type: "ticket" })
                                    }
                                />
                                <MemberAbsences
                                    api={api}
                                    Modal={Modal}
                                    liveTick={liveTick}
                                    notify={notify}
                                />
                            </>
                        )}
                    </div>
                    <div className="page-footer">
                        <span>Created by Khalid</span>
                        <img
                            className="space-small-logo"
                            src="/images/club/club-logo.webp"
                            alt="Club Élite des Jeunes"
                        />
                    </div>
                </main>
            </div>
            {moreOpen && (
                <div
                    className="mobile-more-backdrop"
                    onClick={() => setMoreOpen(false)}
                />
            )}
            {moreOpen && (
                <div className="mobile-more" role="menu">
                    {overflowNav.map(([id, label, Icon]) => (
                        <button
                            key={id}
                            role="menuitem"
                            className={page === id ? "active" : ""}
                            onClick={() => {
                                setPage(id);
                                setMoreOpen(false);
                            }}
                        >
                            <Icon size={20} />
                            <span>
                                {id === "requests" ? t("Requests") : label}
                            </span>
                        </button>
                    ))}
                </div>
            )}
            <nav className="mobile-nav" aria-label={t("Main navigation")}>
                {mainNav.map(([id, label, Icon]) => (
                    <button
                        key={id}
                        className={page === id && !moreOpen ? "active" : ""}
                        aria-current={page === id ? "page" : undefined}
                        onClick={() => {
                            setPage(id);
                            setMoreOpen(false);
                        }}
                    >
                        <span className="nav-icon">
                            <Icon size={21} />
                            {id === "requests" && pendingRequests > 0 && (
                                <b
                                    className="nav-badge"
                                    aria-label={t("{count} pending", {
                                        count: pendingRequests,
                                    })}
                                >
                                    {pendingRequests}
                                </b>
                            )}
                        </span>
                        <span>{id === "requests" ? t("Requests") : label}</span>
                    </button>
                ))}
                {overflowNav.length > 0 && (
                    <button
                        className={
                            moreOpen || overflowNav.some(([id]) => id === page)
                                ? "active"
                                : ""
                        }
                        aria-expanded={moreOpen}
                        onClick={() => setMoreOpen((open) => !open)}
                    >
                        <Menu size={21} />
                        <span>{t("More")}</span>
                    </button>
                )}
            </nav>
            {toast && (
                <div className="toast" role="status">
                    <CheckCircle2 size={20} />
                    <span>{t(toast)}</span>
                    <button
                        className="icon-button"
                        aria-label={t("Dismiss message")}
                        onClick={() => setToast(null)}
                    >
                        <X size={16} />
                    </button>
                </div>
            )}
            {modal?.type === "award" && (
                <AwardDialog
                    {...{ api, Modal, norms, saved }}
                    member={modal.member}
                    day={date}
                    close={() => setModal(null)}
                />
            )}
            {modal?.type === "remark" && (
                <RemarkDialog
                    {...{ api, Modal, saved }}
                    member={modal.member}
                    day={date}
                    close={() => setModal(null)}
                />
            )}
            {modal?.type === "history" && (
                <HistoryDialog
                    {...{ api, Modal }}
                    member={modal.member}
                    close={() => setModal(null)}
                />
            )}
            {modal?.type === "scan" && (
                <Scanner
                    mode={modal.mode}
                    close={() => setModal(null)}
                    onResult={(data) => {
                        if (modal.mode === "activation")
                            setModal({ type: "member", member: data.user });
                        else refresh({ silent: true });
                    }}
                />
            )}
            {modal?.type === "member" && (
                <MemberForm
                    member={modal.member}
                    close={() => setModal(null)}
                    saved={saved}
                    approved={(result) => {
                        setModal({
                            type: "credentials",
                            member: result,
                            password: result.temporary_password,
                        });
                        refresh();
                    }}
                    refuse={(member) => setModal({ type: "refuse", member })}
                    canDelete={
                        superAdmin &&
                        modal.member.id !== session.user.id &&
                        modal.member.role !== "super_admin"
                    }
                />
            )}
            {modal?.type === "super-code" && (
                <SuperAdminCodeDialog
                    member={modal.member}
                    close={() => setModal(null)}
                    done={(changed) => {
                        if (modal.member.id === session.user.id) {
                            setSession({ ...session, user: changed });
                        }
                        saved(t("Role updated."));
                    }}
                />
            )}
            {modal?.type === "credentials" && (
                <CredentialsDialog
                    member={modal.member}
                    password={modal.password}
                    close={() => setModal(null)}
                />
            )}{" "}
            {modal?.type === "event" && (
                <EventForm
                    event={modal.event}
                    members={members}
                    close={() => setModal(null)}
                    saved={saved}
                />
            )}{" "}
            {modal?.type === "ticket" && (
                <Modal title={t("Your club pass")} close={() => setModal(null)}>
                    <TicketCard
                        ticket={session.ticket}
                        role={session.user.role}
                    />
                </Modal>
            )}
            {modal?.type === "member-card" && (
                <MemberCard
                    api={api}
                    Modal={Modal}
                    member={modal.member}
                    close={() => setModal(null)}
                    showHistory={(member) =>
                        setModal({ type: "history", member })
                    }
                />
            )}
            {modal?.type === "absence" && (
                <AbsenceReviewDialog
                    api={api}
                    Modal={Modal}
                    absence={modal.absence}
                    close={() => setModal(null)}
                    saved={(message) => {
                        setModal(null);
                        notify(message);
                        refresh({ silent: true });
                    }}
                />
            )}
            {modal?.type === "notifications" && (
                <Modal title={t("Notifications")} close={() => setModal(null)}>
                    <NotificationPanel
                        api={api}
                        feed={feed}
                        open={(target) => {
                            setModal(null);
                            if (pagesFor(session.user).includes(target))
                                setPage(target);
                        }}
                    />
                </Modal>
            )}
            {modal?.type === "install" && (
                <Modal
                    title={t("Install the app")}
                    close={() => setModal(null)}
                >
                    <div className="install-content">
                        <Download size={40} />
                        <p>
                            {t("On iPhone, open this site in Safari, tap")}{" "}
                            <strong>{t("Share")}</strong>
                            {t(", then")}{" "}
                            <strong>{t("Add to Home Screen")}</strong>.
                        </p>
                        <p>
                            {t("On Android, open your browser menu and choose")}{" "}
                            <strong>{t("Install app")}</strong>
                            {t("or")} <strong>{t("Add to Home screen")}</strong>
                            .
                        </p>
                    </div>
                </Modal>
            )}
            {modal?.type === "credentials-many" && (
                <CredentialsList
                    done={modal.done}
                    close={() => setModal(null)}
                />
            )}
            {modal?.type === "refuse-many" && (
                <Modal
                    title={
                        modal.list.length === 1
                            ? t("Refuse this request?")
                            : t("Refuse {count} requests?", {
                                  count: modal.list.length,
                              })
                    }
                    close={() => setModal(null)}
                >
                    <p>
                        {t(
                            "These requests will be deleted. The people can send a new request later.",
                        )}
                    </p>
                    <ul className="plain-list">
                        {modal.list.map((m) => (
                            <li key={m.id}>{m.name}</li>
                        ))}
                    </ul>
                    <div className="modal-actions">
                        <button
                            className="button secondary"
                            onClick={() => setModal(null)}
                        >
                            {t("Keep request")}
                        </button>
                        <button
                            className="button destructive"
                            disabled={working}
                            onClick={() =>
                                action(async () => {
                                    for (const m of modal.list) {
                                        await api(
                                            `admin/users/${m.id}/request`,
                                            { method: "DELETE" },
                                        );
                                    }
                                    saved(t("Requests refused."));
                                })
                            }
                        >
                            {t("Refuse requests")}
                        </button>
                    </div>
                </Modal>
            )}
            {modal?.type === "refuse" && (
                <Modal
                    title={t("Refuse this request?")}
                    close={() => setModal(null)}
                >
                    <p>
                        {t(
                            "{name}'s request will be deleted. They can send a new request later.",
                            { name: modal.member.name },
                        )}
                    </p>
                    <div className="modal-actions">
                        <button
                            className="button secondary"
                            onClick={() => setModal(null)}
                        >
                            {t("Keep request")}
                        </button>
                        <button
                            className="button destructive"
                            disabled={working}
                            onClick={() =>
                                action(async () => {
                                    await api(
                                        `admin/users/${modal.member.id}/request`,
                                        { method: "DELETE" },
                                    );
                                    saved(t("Request refused."));
                                })
                            }
                        >
                            {t("Refuse request")}
                        </button>
                    </div>
                </Modal>
            )}
            {modal?.type === "delete" && (
                <Modal
                    title={t("Delete this event?")}
                    close={() => setModal(null)}
                >
                    <p>
                        “{modal.event.title}
                        {t(
                            "” and its reservations will be permanently removed.",
                        )}
                    </p>
                    <div className="modal-actions">
                        <button
                            className="button secondary"
                            onClick={() => setModal(null)}
                        >
                            {t("Keep event")}
                        </button>
                        <button
                            className="button destructive"
                            disabled={working}
                            onClick={() =>
                                action(async () => {
                                    await api(
                                        "admin/events/" + modal.event.id,
                                        { method: "DELETE" },
                                    );
                                    saved(t("Event deleted."));
                                })
                            }
                        >
                            {t("Delete event")}
                        </button>
                    </div>
                </Modal>
            )}
        </div>
    );
}
loadMessages().then(() =>
    createRoot(document.getElementById("root")).render(<App />),
);
if ("serviceWorker" in navigator && import.meta.env.PROD)
    window.addEventListener("load", () =>
        navigator.serviceWorker.register("/sw.js").catch(() => {}),
    );

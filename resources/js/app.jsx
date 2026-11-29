import React, { useEffect, useRef, useState } from "react";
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
    Download,
    Edit3,
    LayoutDashboard,
    LogOut,
    Mail,
    MapPin,
    Plus,
    QrCode,
    ScanLine,
    Search,
    ShieldCheck,
    Sparkles,
    Ticket,
    Trash2,
    UserRound,
    UserRoundCheck,
    Users,
    X,
} from "lucide-react";
import "../css/app.css";
import "../css/club.css";
import {
    t,
    useLocale,
    localeTag,
    LanguageSwitcher,
    weekdays,
    validationMessage,
} from "./i18n";
import PhotoUpload from "./PhotoUpload";
import PasswordInput from "./PasswordInput";
import SiteManager from "./SiteManager";
import { siteText } from "./siteWords";
import { setLanguage } from "./i18n";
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
} from "./Community";

async function api(path, options = {}) {
    const form = options.body instanceof FormData;
    const response = await fetch("/api/" + path, {
        credentials: "same-origin",
        ...options,
        headers: {
            Accept: "application/json",
            "X-CSRF-TOKEN": document.querySelector('meta[name="csrf-token"]')
                .content,
            ...(form ? {} : { "Content-Type": "application/json" }),
            ...options.headers,
        },
        body: options.body
            ? form
                ? options.body
                : JSON.stringify(options.body)
            : undefined,
    });
    const data = await response.json().catch(() => ({}));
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
const initials = (name) =>
    name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("");
function Avatar({ user, large = false }) {
    return user.photo ? (
        <img
            className={"avatar " + (large ? "large" : "")}
            src={"/storage/" + user.photo}
            alt={user.name}
        />
    ) : (
        <span className={"avatar " + (large ? "large" : "")}>
            {initials(user.name)}
        </span>
    );
}
function Brand() {
    const locale = useLocale();
    return (
        <div className="brand club-identity">
            <img src="/images/club/club-logo.png" alt="Club Élite des Jeunes" />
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
function TicketCard({ ticket, pending = false }) {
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
                    ? t("YOUR FIRST STEP STARTS HERE")
                    : t("YOUR MEMBERSHIP PASS")}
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
            <span className={"badge " + (pending ? "amber" : "green")}>
                {pending ? t("Awaiting activation") : t("Active member")}
            </span>
            <div className="ticket-note">
                {pending
                    ? t(
                          "Save this ticket and show it to your club manager. They will activate your account and give you your password.",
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
function Auth({ onLogin }) {
    const authLocale = useLocale();
    const [fullName, setFullName] = useState("");
    const [register, setRegister] = useState(
            () => new URLSearchParams(location.search).get("register") === "1",
        ),
        [ticket, setTicket] = useState(() => {
            try {
                return JSON.parse(
                    localStorage.getItem("gather-pending-ticket"),
                );
            } catch {
                return null;
            }
        }),
        [busy, setBusy] = useState(false),
        [error, setError] = useState("");
    async function submit(e) {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
            const form = new FormData(e.currentTarget);
            if (register) {
                const data = await api("register", {
                    method: "POST",
                    body: form,
                });
                setTicket(data.ticket);
                localStorage.setItem(
                    "gather-pending-ticket",
                    JSON.stringify(data.ticket),
                );
            } else {
                const data = await api("login", {
                    method: "POST",
                    body: Object.fromEntries(form),
                });
                localStorage.removeItem("gather-pending-ticket");
                onLogin(data);
            }
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <div
            className={`auth-page${register && !ticket ? " auth-register" : ""}`}
        >
            <div className="auth-language">
                <LanguageSwitcher />
                <div className="auth-site-link">
                    <a href={"/?lang=" + authLocale}>
                        {siteText(authLocale, "View website")}
                    </a>
                </div>
            </div>
            <div className="auth-story">
                <Brand />
                <div className="story-content">
                    <span className="pill">
                        <span className="live-dot" />
                        {t("A LITTLE MORE CONNECTED")}
                    </span>
                    <h1>
                        {t("Good people.")}
                        <br />
                        {t("Great moments.")}
                        <br />
                        <em>{t("One community.")}</em>
                    </h1>
                    <p>
                        {t(
                            "Your next experience starts here. A space to show up, connect, and be part of something good.",
                        )}
                    </p>
                    <div className="story-art">
                        <div className="orbit orbit-one" />
                        <div className="orbit orbit-two" />
                        <div className="art-pass">
                            <QrCode size={58} />
                            <span>{t("YOU BELONG HERE")}</span>
                        </div>
                        <span className="art-star">✳</span>
                    </div>
                </div>
                <div className="story-bottom">
                    {t("YOUR CLUB, CONNECTED")}
                    <span>{t("EST. 2026")}</span>
                </div>
            </div>
            <main className="auth-form-side">
                <div className="mobile-brand">
                    <Brand />
                </div>
                <div className="auth-form-wrap">
                    {ticket ? (
                        <>
                            <TicketCard ticket={ticket} pending />
                            <button
                                className="text-button full"
                                onClick={() => {
                                    setTicket(null);
                                    setRegister(false);
                                }}
                            >
                                {t("Already activated? Sign in")}{" "}
                                <ArrowRight size={16} />
                            </button>
                            <button
                                className="text-button full"
                                onClick={() => {
                                    localStorage.removeItem(
                                        "gather-pending-ticket",
                                    );
                                    setTicket(null);
                                    setRegister(true);
                                }}
                            >
                                {t("Register another member")}
                            </button>
                        </>
                    ) : (
                        <>
                            <span className="eyebrow">
                                {register
                                    ? t("MAKE IT OFFICIAL")
                                    : t("WELCOME TO YOUR CLUB")}
                            </span>
                            <h1>
                                {register
                                    ? t("Find your people.")
                                    : t("Welcome back.")}
                            </h1>
                            <p className="auth-description">
                                {register
                                    ? t(
                                          "A few details, and you’re one step closer to joining.",
                                      )
                                    : t(
                                          "Your community is waiting. Let’s get you inside.",
                                      )}
                            </p>
                            <form onSubmit={submit}>
                                {register ? (
                                    <>
                                        <PhotoUpload name={fullName} />
                                        <label>
                                            {t("Full name")}
                                            <input
                                                name="name"
                                                autoComplete="name"
                                                value={fullName}
                                                onChange={(event) =>
                                                    setFullName(
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder={t("e.g. Khalid")}
                                                required
                                                maxLength={120}
                                            />
                                        </label>
                                        <label>
                                            {t("Email address")}
                                            <input
                                                name="email"
                                                type="email"
                                                autoComplete="email"
                                                placeholder="you@example.com"
                                                required
                                            />
                                        </label>
                                        <label>
                                            {t("Phone number")}
                                            <input
                                                name="phone"
                                                type="tel"
                                                autoComplete="tel"
                                                placeholder="+212600000000"
                                                pattern="\+?[0-9]{8,15}"
                                                required
                                            />
                                            <small>
                                                {t(
                                                    "Include country code, without spaces.",
                                                )}
                                            </small>
                                        </label>
                                    </>
                                ) : (
                                    <>
                                        <label>
                                            {t("Email or phone number")}
                                            <input
                                                name="login"
                                                autoComplete="username"
                                                placeholder={t(
                                                    "you@example.com or +212…",
                                                )}
                                                required
                                            />
                                        </label>
                                        <PasswordInput
                                            label={t("Password")}
                                            name="password"
                                            autoComplete="current-password"
                                            placeholder={t(
                                                "Enter your password",
                                            )}
                                            required
                                        />
                                        <p className="form-help">
                                            <ShieldCheck size={15} />
                                            {t(
                                                "Use the password given by your club manager.",
                                            )}
                                        </p>
                                    </>
                                )}
                                {error && (
                                    <div className="error" role="alert">
                                        {t(error)}
                                    </div>
                                )}
                                <button
                                    className="button primary full"
                                    disabled={busy}
                                >
                                    {busy
                                        ? t("Just a moment…")
                                        : register
                                          ? t("Create my ticket")
                                          : t("Sign in")}
                                    <ArrowRight size={18} />
                                </button>
                            </form>
                            <p className="auth-switch">
                                {register
                                    ? t("Already a member?")
                                    : t("New around here?")}{" "}
                                <button
                                    onClick={() => {
                                        setRegister(!register);
                                        setError("");
                                    }}
                                >
                                    {register
                                        ? t("Sign in")
                                        : t("Join the club")}
                                </button>
                            </p>
                            <div className="auth-footnote">
                                <span />
                                {t("A space for real connections")}
                                <span />
                            </div>
                        </>
                    )}
                </div>
            </main>
        </div>
    );
}
function Scanner({ mode, close, onResult }) {
    const [error, setError] = useState(""),
        [busy, setBusy] = useState(false),
        [camera, setCamera] = useState(false);
    const scannerRef = useRef(null),
        lock = useRef(false),
        mounted = useRef(true);
    useEffect(
        () => () => {
            mounted.current = false;
            const scanner = scannerRef.current;
            if (scanner?.isScanning) scanner.stop().catch(() => {});
        },
        [],
    );
    async function submit(code) {
        if (lock.current) return;
        lock.current = true;
        setBusy(true);
        setError("");
        try {
            const data = await api("admin/scan", {
                method: "POST",
                body: { code, mode },
            });
            if (scannerRef.current?.isScanning) await scannerRef.current.stop();
            onResult(data);
        } catch (e) {
            setError(e.message);
            lock.current = false;
        } finally {
            if (mounted.current) setBusy(false);
        }
    }
    async function start() {
        setError("");
        try {
            const { Html5Qrcode } = await import("html5-qrcode");
            const s = scannerRef.current || new Html5Qrcode("qr-reader");
            scannerRef.current = s;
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
            {error && (
                <p className="error" role="alert">
                    {error}
                </p>
            )}
        </Modal>
    );
}
function MemberForm({ member, close, saved }) {
    const [busy, setBusy] = useState(false),
        [error, setError] = useState("");
    const pending = member.status === "pending";
    async function submit(e) {
        e.preventDefault();
        setBusy(true);
        try {
            await api("admin/users/" + member.id, {
                method: "PATCH",
                body: Object.fromEntries(new FormData(e.currentTarget)),
            });
            saved(
                pending
                    ? t(
                          "Account activated. Give the member their login and password.",
                      )
                    : t("Member updated."),
            );
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <Modal
            title={pending ? t("Welcome a new member") : t("Member details")}
            subtitle={
                pending
                    ? t("Review their details and set their first password.")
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
                            ? t("First password")
                            : t("Reset password (optional)")
                    }
                    name="password"
                    minLength={8}
                    maxLength={128}
                    required={pending}
                    autoComplete="new-password"
                    placeholder={t("At least 8 characters")}
                />
                <p className="form-help">
                    {t(
                        "Share the email or phone and password directly with the member.",
                    )}
                </p>
                <label>
                    {t("Account status")}
                    <select
                        name="status"
                        defaultValue={pending ? "active" : member.status}
                    >
                        <option value="active">{t("Active")}</option>
                        <option value="suspended">{t("Suspended")}</option>
                        <option value="rejected">{t("Rejected")}</option>
                    </select>
                </label>
                {error && <p className="error">{error}</p>}
                <button className="button primary full" disabled={busy}>
                    {busy
                        ? t("Saving…")
                        : pending
                          ? t("Activate account")
                          : t("Save changes")}
                    <Check size={18} />
                </button>
            </form>
        </Modal>
    );
}
function EventForm({ event, members, close, saved }) {
    const [selected, setSelected] = useState(
            event?.recipients?.map((x) => x.id) || [],
        ),
        [error, setError] = useState(""),
        [busy, setBusy] = useState(false);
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
        setBusy(true);
        const data = new FormData(e.currentTarget);
        selected.forEach((id) => data.append("recipients[]", id));
        data.set("starts_at", new Date(data.get("starts_at")).toISOString());
        try {
            await api("admin/events" + (event ? "/" + event.id : ""), {
                method: "POST",
                body: data,
            });
            saved(event ? t("Event updated.") : t("Your event is live."));
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <Modal
            title={event ? t("Edit the experience") : t("Create an experience")}
            subtitle={t("Give your community something to look forward to.")}
            close={close}
            wide
        >
            <form onSubmit={submit}>
                <label>
                    {t("Event title")}
                    <input
                        name="title"
                        defaultValue={event?.title}
                        placeholder={t("What are we getting together for?")}
                        required
                        maxLength={150}
                    />
                </label>
                <label>
                    {t("Description")}
                    <textarea
                        name="description"
                        defaultValue={event?.description}
                        placeholder={t("Tell members what to expect…")}
                        required
                        maxLength={5000}
                        rows={3}
                    />
                </label>
                <div className="form-row">
                    <label>
                        {t("Date & time")}
                        <input
                            name="starts_at"
                            type="datetime-local"
                            defaultValue={localDate}
                            required
                        />
                    </label>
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
                            (m) => m.status === "active" && m.role === "member",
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
                {error && <p className="error">{error}</p>}
                <button className="button primary full" disabled={busy}>
                    {busy
                        ? t("Saving…")
                        : event
                          ? t("Save event")
                          : t("Publish event")}
                    <ArrowUpRight size={18} />
                </button>
            </form>
        </Modal>
    );
}
function Calendar({ date, setDate, month, setMonth, days }) {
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
                                (key === today() ? "today" : "")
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
}) {
    const rows = (data.rows || []).filter((m) =>
        (m.name + " " + m.email + " " + m.phone)
            .toLowerCase()
            .includes(search.toLowerCase()),
    );
    function exportCsv() {
        const cell = (v) =>
            '"' +
            String(v ?? "")
                .replace(/"/g, '""')
                .replace(/^[=+@-]/, "'$&") +
            '"';
        const csv =
            "Name,Email,Phone,Checked in\r\n" +
            rows
                .map((r) =>
                    [r.name, r.email, r.phone, r.checked_in_at]
                        .map(cell)
                        .join(","),
                )
                .join("\r\n");
        const url = URL.createObjectURL(
            new Blob([csv], { type: "text/csv;charset=utf-8" }),
        );
        const a = document.createElement("a");
        a.href = url;
        a.download = `attendance-${date}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    }
    return (
        <>
            <div className="stats-grid">
                <Stat
                    icon={UserRoundCheck}
                    label={t("Checked in today")}
                    value={data.today ?? "—"}
                    note={t("Every visit counts")}
                    tone="green"
                />
                <Stat
                    icon={Users}
                    label={t("Active members")}
                    value={data.members ?? "—"}
                    note={t("Part of your community")}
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
                    note={t("Ready for a warm welcome")}
                    tone="blue"
                />
            </div>
            <div className="attendance-layout">
                <div className="calendar-column">
                    <Calendar
                        {...{ date, setDate, month, setMonth }}
                        days={data.days || {}}
                    />
                    <div className="scan-promo">
                        <span className="promo-icon">
                            <QrCode size={28} />
                        </span>
                        <h3>
                            {t("A quick scan.")}
                            <br />
                            {t("A warm welcome.")}
                        </h3>
                        <p>
                            {t("Check members in with their personal QR code.")}
                        </p>
                        <button className="button" onClick={scan}>
                            {t("Open scanner")}
                            <ArrowUpRight size={17} />
                        </button>
                        <div className="promo-orbit" />
                    </div>
                </div>
                <section className="panel attendance-panel">
                    <div className="attendance-top">
                        <div>
                            <span className="eyebrow">
                                {t("DAILY ATTENDANCE")}
                            </span>
                            <h2>
                                {dateLabel(date, { weekday: "long" })}
                                <span className="count-pill">
                                    {data.rows?.length || 0}
                                </span>
                            </h2>
                            <p>
                                {t("Everyone who showed up. All in one place.")}
                            </p>
                        </div>
                        <button
                            className="button secondary small"
                            onClick={exportCsv}
                            disabled={!rows.length}
                        >
                            <Download size={15} />
                            {t("Export")}
                        </button>
                    </div>
                    <div className="table-tools">
                        <div className="search-field">
                            <Search size={17} />
                            <input
                                aria-label={t("Search check-ins")}
                                placeholder={t(
                                    "Search by name, email or phone…",
                                )}
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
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
                                                                {r.email}
                                                            </bdi>
                                                        </small>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                <span className="inline muted">
                                                    <Clock3 size={14} />
                                                    {timeLabel(r.checked_in_at)}
                                                </span>
                                            </td>
                                            <td>
                                                <span className="presence">
                                                    <CheckCircle2 size={15} />
                                                    {t(
                                                        r.banned_at
                                                            ? "Banned"
                                                            : "Present",
                                                    )}
                                                </span>
                                            </td>
                                            <td>
                                                <button
                                                    className="text-button"
                                                    onClick={() => history(r)}
                                                >
                                                    ⭐ {r.day_stars || 0} · +
                                                    {r.day_points || 0}
                                                </button>
                                                <RemarkBadge member={r} />
                                            </td>
                                            <td>
                                                <div className="community-actions">
                                                    <button
                                                        className="button secondary small"
                                                        disabled={Boolean(
                                                            r.banned_at,
                                                        )}
                                                        onClick={() => award(r)}
                                                        aria-label={t(
                                                            "Award a star",
                                                        )}
                                                    >
                                                        <Star size={17} />
                                                    </button>
                                                    <button
                                                        className="button secondary small"
                                                        disabled={Boolean(
                                                            r.banned_at,
                                                        )}
                                                        onClick={() =>
                                                            remark(r)
                                                        }
                                                    >
                                                        <MessageSquare
                                                            size={16}
                                                        />
                                                        {t("Add a remark")}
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
                            icon={CalendarDays}
                            title={
                                search
                                    ? t("No members found")
                                    : t("A fresh page for today")
                            }
                        >
                            {search
                                ? t("Try another name or email.")
                                : t(
                                      "Scan a member’s QR code and their check-in will appear here.",
                                  )}
                        </Empty>
                    )}
                    <div className="table-footer">
                        {t("{count} members present", { count: rows.length })}{" "}
                        <span>{t("Club time · Africa/Casablanca")}</span>
                    </div>
                </section>
            </div>
        </>
    );
}
function Stat({ icon: Icon, label, value, note, tone }) {
    return (
        <div className="stat">
            <div className="stat-top">
                <span>{label}</span>
                <span className={"stat-icon " + tone}>
                    <Icon size={19} />
                </span>
            </div>
            <strong>{value}</strong>
            <small>{note}</small>
        </div>
    );
}
function Members({ members, requests, edit, scan }) {
    const [query, setQuery] = useState(""),
        [status, setStatus] = useState("all");
    const filtered = members.filter(
        (m) =>
            (requests ? m.status === "pending" : m.status !== "pending") &&
            (status === "all" || status === m.status) &&
            (m.name + " " + m.email + " " + m.phone)
                .toLowerCase()
                .includes(query.toLowerCase()),
    );
    return (
        <section className="panel">
            <div className="attendance-top">
                <div>
                    <h2>
                        {requests
                            ? t("A place in your community")
                            : t("Your community")}{" "}
                        <span className="count-pill">{filtered.length}</span>
                    </h2>
                    <p>
                        {requests
                            ? t(
                                  "Review registration tickets and welcome your newest members.",
                              )
                            : t("The people who make your club what it is.")}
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
                    <select
                        aria-label={t("Filter account status")}
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                    >
                        <option value="all">{t("All statuses")}</option>
                        <option value="active">{t("Active")}</option>
                        <option value="suspended">{t("Suspended")}</option>
                        <option value="rejected">{t("Rejected")}</option>
                    </select>
                )}
            </div>
            {filtered.length ? (
                <div className="table-scroll">
                    <table>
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
                                    <td className="nowrap">
                                        <bdi dir="ltr">{m.phone}</bdi>
                                    </td>
                                    <td className="nowrap">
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
                                        <button
                                            className="button secondary small"
                                            onClick={() => edit(m)}
                                        >
                                            {requests
                                                ? t("Review")
                                                : t("Manage")}
                                            <ArrowUpRight size={14} />
                                        </button>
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
                              : t("Your community starts here")
                    }
                >
                    {requests
                        ? t("New registration tickets will appear here.")
                        : t("Approved members will appear in this space.")}
                </Empty>
            )}
        </section>
    );
}
function Countdown({ date }) {
    const [now, setNow] = useState(Date.now());
    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 60000);
        return () => clearInterval(id);
    }, []);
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
    const [filter, setFilter] = useState("upcoming");
    const visible = events.filter(
        (e) =>
            filter === "all" ||
            (filter === "upcoming"
                ? new Date(e.starts_at) > new Date()
                : e.booked),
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
                    {t("{count} experiences", { count: visible.length })}
                </span>
            </div>
            {visible.length ? (
                <div className="events-grid">
                    {visible.map((e, i) => (
                        <article className="event-card" key={e.id}>
                            <div className={"event-cover cover-" + (i % 3)}>
                                {e.cover ? (
                                    <img
                                        src={"/storage/" + e.cover}
                                        alt={e.title}
                                    />
                                ) : (
                                    <>
                                        <span className="event-art-circle" />
                                        <Sparkles
                                            className="event-art-icon"
                                            size={72}
                                        />
                                        <span className="event-cover-label">
                                            {t("MADE FOR")}
                                            <br />
                                            {t("GOOD COMPANY.")}
                                        </span>
                                    </>
                                )}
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
                                <span className="event-audience">
                                    {admin && e.recipients?.length
                                        ? t("Invitation only")
                                        : t("Club experience")}
                                </span>
                            </div>
                            <div className="event-body">
                                <Countdown date={e.starts_at} />
                                <h2>{e.title}</h2>
                                <div className="event-meta">
                                    <span>
                                        <Clock3 size={14} />
                                        {dateLabel(e.starts_at)} ·{" "}
                                        {timeLabel(e.starts_at)}
                                    </span>
                                    {e.location && (
                                        <span>
                                            <MapPin size={14} />
                                            {e.location}
                                        </span>
                                    )}
                                </div>
                                <p className="event-description">
                                    {e.description}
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
                                        {t(
                                            "Room for everyone · {count} going",
                                            { count: e.bookings_count },
                                        )}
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
                                                    { title: e.title },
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
                                                new Date(e.starts_at) <=
                                                    new Date() ||
                                                (!e.booked &&
                                                    e.capacity &&
                                                    e.bookings_count >=
                                                        e.capacity)
                                            }
                                            onClick={() => book(e)}
                                        >
                                            {e.booked
                                                ? t("Cancel reservation")
                                                : new Date(e.starts_at) <=
                                                    new Date()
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
                    <Empty
                        icon={CalendarDays}
                        title={t("Good things are on the way")}
                    >
                        {admin
                            ? t(
                                  "Create an event and bring your community together.",
                              )
                            : t(
                                  "Your next club experiences will appear here. Check back soon.",
                              )}
                    </Empty>
                </div>
            )}
        </>
    );
}
function Profile({ session, showTicket }) {
    const u = session.user;
    return (
        <>
            <div className="member-hero">
                <div>
                    <span className="pill">{t("THIS IS YOUR SPACE")}</span>
                    <h1>
                        {t("Good to see you,")}
                        <br />
                        {u.name.split(" ")[0]}
                        <span className="lime">.</span>
                    </h1>
                    <p>{t("A community is better when you’re part of it.")}</p>
                    <button className="button" onClick={showTicket}>
                        <QrCode size={18} />
                        {t("Show my membership pass")}
                    </button>
                </div>
                <div className="hero-member-card">
                    <img
                        className="space-small-logo"
                        src="/images/club/club-logo.png"
                        alt="Club Élite des Jeunes"
                    />
                    <Avatar user={u} large />
                    <strong dir="auto">{u.name}</strong>
                    <span className="mini-card-status">
                        <span className="live-dot" />
                        {t(u.banned_at ? "Banned" : "Active member")}
                    </span>
                    <div className="mini-card-bottom">
                        <span>{t("YOUR MEMBERSHIP PASS")}</span>
                        <QrCode size={25} />
                    </div>
                </div>
            </div>
            <div className="profile-grid">
                <section className="panel profile-panel">
                    <div className="panel-title">
                        <h3>{t("My membership")}</h3>
                        <span
                            className={
                                u.banned_at
                                    ? "badge remark-level-3"
                                    : "badge green"
                            }
                        >
                            {t(u.banned_at ? "Banned" : "Active")}
                        </span>
                    </div>
                    <Avatar user={u} large />
                    <h2>{u.name}</h2>
                    <p className="muted">
                        {t("Member since")}{" "}
                        {dateLabel(u.created_at, {
                            month: "long",
                            year: "numeric",
                            day: undefined,
                        })}
                    </p>
                    <div className="profile-detail">
                        <Mail size={18} />
                        <div>
                            <small>{t("Email address")}</small>
                            <bdi dir="ltr">{u.email}</bdi>
                        </div>
                    </div>
                    <div className="profile-detail">
                        <UserRound size={18} />
                        <div>
                            <small>{t("Phone number")}</small>
                            <bdi dir="ltr">{u.phone}</bdi>
                        </div>
                    </div>
                    <p className="form-help">
                        {t(
                            "Need to update your details? Your club manager can help.",
                        )}
                    </p>
                </section>
                <section className="panel">
                    <div className="panel-title">
                        <h3>{t("My recent visits")}</h3>
                        <span className="count-pill">
                            {session.visits.length}
                        </span>
                    </div>
                    {session.visits.length ? (
                        <div className="visits">
                            {session.visits.map((v) => (
                                <div className="visit" key={v.id}>
                                    <span className="visit-icon">
                                        <Check size={18} />
                                    </span>
                                    <div>
                                        <strong>
                                            {dateLabel(v.day, {
                                                weekday: "long",
                                            })}
                                        </strong>
                                        <small>
                                            {t("Checked in at")}{" "}
                                            {timeLabel(v.checked_in_at)}
                                        </small>
                                    </div>
                                    <span className="badge green">
                                        {t("Present")}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <Empty
                            icon={ScanLine}
                            title={t("Your first visit awaits")}
                        >
                            {t(
                                "Show your membership pass when you arrive. Your visits will be collected here.",
                            )}
                        </Empty>
                    )}
                </section>
            </div>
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
        [install, setInstall] = useState(null),
        [working, setWorking] = useState(false);
    const admin = session?.user.role === "admin";
    const operator =
        ["admin", "staff"].includes(session?.user.role) &&
        !session?.user.banned_at;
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
                setPage(
                    new URLSearchParams(location.search).get("page") ===
                        "events"
                        ? "events"
                        : ["admin", "staff"].includes(s.user.role) &&
                            !s.user.banned_at
                          ? "attendance"
                          : "profile",
                );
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
    async function refresh() {
        setLoading(true);
        setLoadError("");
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
            setLoadError(e.message);
        } finally {
            setLoading(false);
        }
    }
    useEffect(() => {
        if (session) refresh();
    }, [session?.user.id, session?.user.role, date, month, page]);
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
    if (!ready)
        return (
            <div className="loading-page">
                <Brand />
                <p>{t("Getting your space ready…")}</p>
            </div>
        );
    if (!session)
        return (
            <Auth
                onLogin={(s) => {
                    setSession(s);
                    setPage(
                        new URLSearchParams(location.search).get("page") ===
                            "events"
                            ? "events"
                            : ["admin", "staff"].includes(s.user.role) &&
                                !s.user.banned_at
                              ? "attendance"
                              : "profile",
                    );
                }}
            />
        );
    const nav = operator
        ? [
              ["attendance", t("Attendance"), LayoutDashboard],
              ...(admin ? [["requests", t("Account requests"), Ticket]] : []),
              ["events", t("Events"), CalendarDays],
              ["members", t("Members"), Users],
              ...(admin
                  ? [
                        ["users", t("Users"), ShieldCheck],
                        ["norms", t("Norms"), Star],
                        ["site", publicLabel("Public website"), Globe2],
                        ["complaints", t("Feedback"), MessageSquare],
                    ]
                  : []),
          ]
        : [
              ["profile", t("My space"), UserRound],
              ["complaints", t("Feedback"), MessageSquare],
              ["events", t("Events"), CalendarDays],
          ];
    const titles = {
        site: [
            publicLabel("Public website"),
            publicLabel(
                "Manage your public pages, albums and publications in three languages.",
            ),
        ],
        users: [
            t("Users"),
            t("Manage member, staff and administrator access."),
        ],
        norms: [
            t("Norms"),
            t("Reward the actions that make your club better."),
        ],
        complaints: [t("Feedback"), t("Your voice helps the club grow.")],
        attendance: [
            t("Attendance"),
            t("A little presence makes a big difference."),
        ],
        requests: [
            t("Account requests"),
            t("Every new connection starts with a hello."),
        ],
        events: [
            t("Club experiences"),
            t("Make time for something memorable."),
        ],
        members: [t("Members"), t("Good people. One growing community.")],
        profile: [t("My space"), t("Your people, your moments, your club.")],
    };
    return (
        <div className="app-shell">
            <aside className="sidebar">
                <Brand />
                <div className="club-switch">
                    <span className="club-icon">C</span>
                    <div>
                        <strong>{t("The Club")}</strong>
                        <small>
                            {operator ? t("Administration") : t("Member space")}
                        </small>
                    </div>
                    <ShieldCheck size={17} />
                </div>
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
                    <a className="site-back-link" href={"/?lang=" + locale}>
                        <Globe2 size={18} />
                        {publicLabel("View website")}
                    </a>
                    <button
                        className="install-button"
                        onClick={async () => {
                            if (install) {
                                await install.prompt();
                                setInstall(null);
                            } else setModal({ type: "install" });
                        }}
                    >
                        <Download size={17} />
                        {t("Install the app")}
                        <ArrowUpRight size={15} />
                    </button>
                    <button
                        className="sidebar-user"
                        onClick={() =>
                            action(async () => {
                                await api("logout", { method: "POST" });
                                window.location.href = "/space";
                            })
                        }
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
                    <div className="breadcrumb">
                        {t("Workspace")}
                        <ChevronRight size={13} />
                        <strong>{titles[page][0]}</strong>
                    </div>
                    <div className="topbar-actions">
                        <a
                            className="site-back-link"
                            href={"/?lang=" + locale}
                            aria-label={publicLabel("View website")}
                        >
                            <Globe2 size={18} />
                            {publicLabel("View website")}
                        </a>
                        <LanguageSwitcher />
                        <span className="today-label">
                            {dateLabel(today(), {
                                weekday: "short",
                                year: "numeric",
                            })}
                        </span>
                        {!operator && (
                            <button
                                className="icon-button"
                                aria-label={t("My QR code")}
                                onClick={() => setModal({ type: "ticket" })}
                            >
                                <QrCode size={20} />
                            </button>
                        )}
                        <button
                            className="icon-button notification-button"
                            aria-label={t("Notifications")}
                            onClick={() => setModal({ type: "notifications" })}
                        >
                            <Bell size={20} />
                            <i />
                        </button>
                        <span className="topbar-divider" />
                        <Avatar user={session.user} />
                        <span className="topbar-name">
                            {session.user.name.split(" ")[0]}
                        </span>
                        <button
                            className="icon-button mobile-logout"
                            aria-label={t("Sign out")}
                            onClick={() =>
                                action(async () => {
                                    await api("logout", { method: "POST" });
                                    location.href = "/space";
                                })
                            }
                        >
                            <LogOut size={18} />
                        </button>
                    </div>
                </header>
                <main className="main-content">
                    <div className="page-heading">
                        <div>
                            <span className="eyebrow">
                                {admin
                                    ? t("THE CLUB / ADMINISTRATION")
                                    : t("THE CLUB / COMMUNITY")}
                            </span>
                            <h1>
                                {titles[page][0]}
                                <span className="heading-dot">.</span>
                            </h1>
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
                    {page === "attendance" && (
                        <Attendance
                            data={{
                                ...attendance,
                                rows: (attendance.rows || []).map((row) => ({
                                    ...row,
                                    ...members.find((m) => m.id === row.id),
                                })),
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
                            {...{
                                date,
                                setDate,
                                month,
                                setMonth,
                                search,
                                setSearch,
                            }}
                            scan={() =>
                                setModal({ type: "scan", mode: "attendance" })
                            }
                        />
                    )}{" "}
                    {page === "requests" && admin && (
                        <Members
                            members={members}
                            requests={page === "requests"}
                            edit={(member) =>
                                setModal({ type: "member", member })
                            }
                            scan={() =>
                                setModal({ type: "scan", mode: "activation" })
                            }
                        />
                    )}{" "}
                    {page === "site" && admin && (
                        <SiteManager {...{ api, Modal }} />
                    )}
                    {page === "norms" && admin && (
                        <Norms {...{ api, norms, refresh }} />
                    )}
                    {page === "users" && admin && (
                        <UsersPage
                            members={members}
                            busy={working}
                            edit={(member) =>
                                setModal({ type: "member", member })
                            }
                            changeRole={(member, role) =>
                                action(async () => {
                                    const changed = await api(
                                        `admin/users/${member.id}/role`,
                                        { method: "PATCH", body: { role } },
                                    );
                                    if (member.id === session.user.id) {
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
                            {...{ members, admin }}
                            busy={working}
                            history={(member) =>
                                setModal({ type: "history", member })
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
                        <Complaints {...{ api, admin, events }} />
                    )}
                    {page === "events" && (
                        <Events
                            {...{ events, admin }}
                            edit={(event) => setModal({ type: "event", event })}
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
                                                  "You’re on the list. See you there!",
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
                    {page === "profile" && (
                        <Profile
                            session={session}
                            showTicket={() => setModal({ type: "ticket" })}
                        />
                    )}
                    <div className="page-footer">
                        <span>Created by Khalid</span>
                        <img
                            className="space-small-logo"
                            src="/images/club/club-logo.png"
                            alt="Club Élite des Jeunes"
                        />
                    </div>
                </main>
            </div>
            <nav className="mobile-nav">
                {nav.map(([id, label, Icon]) => (
                    <button
                        key={id}
                        className={page === id ? "active" : ""}
                        onClick={() => setPage(id)}
                    >
                        <Icon size={21} />
                        <span>{id === "requests" ? t("Requests") : label}</span>
                    </button>
                ))}
                <button
                    onClick={() =>
                        setModal(
                            operator
                                ? { type: "scan", mode: "attendance" }
                                : { type: "ticket" },
                        )
                    }
                >
                    <QrCode size={21} />
                    <span>{operator ? t("Scan") : t("My pass")}</span>
                </button>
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
                        else
                            saved(
                                t(
                                    data.duplicate
                                        ? "{name} has already checked in today."
                                        : "{name} checked in successfully.",
                                    { name: data.user.name },
                                ),
                            );
                    }}
                />
            )}
            {modal?.type === "member" && (
                <MemberForm
                    member={modal.member}
                    close={() => setModal(null)}
                    saved={saved}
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
                    <TicketCard ticket={session.ticket} />
                </Modal>
            )}
            {modal?.type === "notifications" && (
                <Modal title={t("Notifications")} close={() => setModal(null)}>
                    <Empty icon={Bell} title={t("A little quiet for now")}>
                        {t(
                            "Club notifications are coming in a future update. You can find current invitations in Events.",
                        )}
                    </Empty>
                </Modal>
            )}
            {modal?.type === "install" && (
                <Modal
                    title={t("Your club, one tap away")}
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
                        <p className="muted">
                            {t(
                                "Installation and camera access require HTTPS (or localhost during development).",
                            )}
                        </p>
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
createRoot(document.getElementById("root")).render(<App />);
if ("serviceWorker" in navigator && import.meta.env.PROD)
    window.addEventListener("load", () =>
        navigator.serviceWorker.register("/sw.js").catch(() => {}),
    );

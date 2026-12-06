import React, { useCallback, useEffect, useState } from "react";
import {
    Bell,
    BellOff,
    BellRing,
    CalendarDays,
    CalendarX2,
    TriangleAlert,
    CheckCheck,
    MessageSquare,
    Smartphone,
    Star,
    Ticket,
} from "lucide-react";
import { t, useLocale } from "./i18n";
import "../css/notifications.css";

const icons = {
    "event.published": CalendarDays,
    "event.reminder": CalendarDays,
    "event.dated": CalendarDays,
    "absence.justified": CalendarX2,
    "absence.reviewed": CalendarX2,
    "absence.warning": TriangleAlert,
    "award.received": Star,
    "membership.requested": Ticket,
    "feedback.received": MessageSquare,
    "feedback.replied": MessageSquare,
    "push.test": BellRing,
    "password.changed": BellRing,
};

/** Converts the server's base64url VAPID key into the bytes the Push API expects. */
function keyBytes(base64) {
    const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4))
        .replace(/-/g, "+")
        .replace(/_/g, "/");
    return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
}

export const pushSupported = () =>
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isInstalled = () =>
    matchMedia("(display-mode: standalone)").matches ||
    navigator.standalone === true;

async function registration() {
    return (
        (await navigator.serviceWorker.getRegistration("/")) ||
        navigator.serviceWorker.register("/sw.js")
    );
}

async function currentSubscription() {
    if (!pushSupported()) return null;
    const existing = await navigator.serviceWorker.getRegistration("/");
    return existing ? existing.pushManager.getSubscription() : null;
}

async function saveSubscription(api, subscription, locale) {
    const json = subscription.toJSON();
    await api("push-subscriptions", {
        method: "POST",
        body: {
            endpoint: json.endpoint,
            keys: json.keys,
            content_encoding: (
                PushManager.supportedContentEncodings || []
            ).includes("aes128gcm")
                ? "aes128gcm"
                : "aesgcm",
            locale,
        },
    });
}

/** Asks for permission, subscribes this device and tells the server. Returns the new state. */
async function enablePush(api, pushKey, locale) {
    const permission = await Notification.requestPermission();
    if (permission !== "granted")
        return permission === "denied" ? "blocked" : "off";
    const worker = await registration();
    await navigator.serviceWorker.ready;
    const subscription =
        (await worker.pushManager.getSubscription()) ||
        (await worker.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: keyBytes(pushKey),
        }));
    await saveSubscription(api, subscription, locale);
    return "on";
}

/**
 * Stops push messages on this device. Called before signing out so a shared phone
 * does not keep receiving the previous member's notifications.
 */
export async function forgetDevice(api) {
    try {
        const subscription = await currentSubscription();
        if (!subscription) return;
        await api("push-subscriptions", {
            method: "DELETE",
            body: { endpoint: subscription.endpoint },
        });
        await subscription.unsubscribe();
        await navigator.clearAppBadge?.();
    } catch {
        // Signing out must never be blocked by the push service.
    }
}

/**
 * Loads the bell feed and keeps it fresh. `reload` is also called by live refresh
 * and when the service worker reports that a push message arrived.
 */
export function useNotifications(api, enabled) {
    const [feed, setFeed] = useState({
        notifications: [],
        unread: 0,
        push_key: null,
    });
    const reload = useCallback(async () => {
        if (!enabled) return;
        try {
            setFeed(await api("notifications"));
        } catch {
            // A missed refresh is retried on the next tick.
        }
    }, [api, enabled]);
    useEffect(() => {
        reload();
    }, [reload]);
    useEffect(() => {
        // Show the unread count on the installed app icon; clear it when everything is read.
        if (!enabled || !navigator.setAppBadge) return;
        const update =
            feed.unread > 0
                ? navigator.setAppBadge(feed.unread)
                : navigator.clearAppBadge();
        update?.catch(() => {});
    }, [enabled, feed.unread]);
    async function markRead(id) {
        const result = await api("notifications/read", {
            method: "POST",
            body: id ? { id } : {},
        });
        setFeed((current) => ({
            ...current,
            unread: result.unread,
            notifications: current.notifications.filter(
                (item) => id && item.id !== id,
            ),
        }));
    }
    return { ...feed, reload, markRead };
}

/** Lets the member turn phone notifications on or off for this device. */
function PushSetting({ api, pushKey }) {
    const locale = useLocale();
    const [state, setState] = useState("checking"),
        [busy, setBusy] = useState(false),
        [error, setError] = useState("");
    const check = useCallback(async () => {
        if (!pushSupported() || !pushKey) {
            setState(isIos() && !isInstalled() ? "install" : "unsupported");
            return;
        }
        if (Notification.permission === "denied") {
            setState("blocked");
            return;
        }
        setState((await currentSubscription()) ? "on" : "off");
    }, [pushKey]);
    useEffect(() => {
        check();
    }, [check]);
    useEffect(() => {
        // Keep push messages in the language the member is currently using.
        currentSubscription()
            .then((subscription) =>
                subscription
                    ? saveSubscription(api, subscription, locale)
                    : null,
            )
            .catch(() => {});
    }, [locale]);
    async function enable() {
        setBusy(true);
        setError("");
        try {
            setState(await enablePush(api, pushKey, locale));
        } catch (e) {
            setError(e.message || t("Something went wrong. Please try again."));
        } finally {
            setBusy(false);
        }
    }
    async function sendTest() {
        setBusy(true);
        setError("");
        try {
            const result = await api("notifications/test", { method: "POST" });
            if (!result.devices)
                setError(
                    t(
                        "No device is registered yet. Turn notifications off and on again.",
                    ),
                );
        } catch (e) {
            setError(e.message || t("Something went wrong. Please try again."));
        } finally {
            setBusy(false);
        }
    }
    async function disable() {
        setBusy(true);
        await forgetDevice(api);
        setBusy(false);
        setState("off");
    }
    if (state === "checking") return null;
    const content = {
        on: [
            BellRing,
            t("Notifications are on for this device."),
            t("Turn off"),
            disable,
        ],
        off: [
            Smartphone,
            t(
                "Get events, reminders and replies on this device, even when the app is closed.",
            ),
            t("Turn on"),
            enable,
        ],
        blocked: [
            BellOff,
            t(
                "Notifications are blocked for this site. Allow them in your browser settings.",
            ),
        ],
        install: [
            Smartphone,
            t(
                "On iPhone, add the club app to your home screen first, then open it to turn on notifications.",
            ),
        ],
        unsupported: [BellOff, t("This browser cannot receive notifications.")],
    }[state];
    const [Icon, message, label, run] = content;
    return (
        <div className={"push-setting is-" + state}>
            <Icon size={20} aria-hidden="true" />
            <p>
                {message}
                {error && <small role="alert">{error}</small>}
            </p>
            {state === "on" && (
                <button
                    type="button"
                    className="button secondary"
                    disabled={busy}
                    onClick={sendTest}
                >
                    {t("Send a test")}
                </button>
            )}
            {label && (
                <button
                    type="button"
                    className={
                        "button " + (state === "on" ? "secondary" : "primary")
                    }
                    disabled={busy}
                    onClick={run}
                >
                    {label}
                </button>
            )}
        </div>
    );
}

const promptKey = "club-push-prompt-until";

/**
 * Asks, once in a while, to turn notifications on for this device. Browsers only allow the
 * permission question after a tap, so this banner is the tap. When permission was already given
 * but this device is not registered yet (a new install, a new browser), it registers quietly.
 */
export function PushPrompt({ api, pushKey }) {
    const locale = useLocale();
    const [visible, setVisible] = useState(false),
        [busy, setBusy] = useState(false);
    useEffect(() => {
        if (!pushSupported() || !pushKey) return;
        (async () => {
            const subscription = await currentSubscription();
            if (Notification.permission === "granted") {
                if (!subscription) await enablePush(api, pushKey, locale);
                return;
            }
            if (Notification.permission !== "default" || subscription) return;
            if (isIos() && !isInstalled()) return;
            let until = 0;
            try {
                until = Number(localStorage.getItem(promptKey)) || 0;
            } catch {}
            if (Date.now() > until) setVisible(true);
        })().catch(() => {});
    }, [pushKey]);
    if (!visible) return null;
    const later = () => {
        try {
            localStorage.setItem(promptKey, String(Date.now() + 7 * 864e5));
        } catch {}
        setVisible(false);
    };
    async function turnOn() {
        setBusy(true);
        try {
            const state = await enablePush(api, pushKey, locale);
            if (state === "on" || state === "blocked") setVisible(false);
            else later();
        } catch {
            later();
        } finally {
            setBusy(false);
        }
    }
    return (
        <div
            className="push-prompt"
            role="region"
            aria-label={t("Notifications")}
        >
            <BellRing size={22} aria-hidden="true" />
            <p>
                <strong>{t("Don’t miss anything")}</strong>
                {t(
                    "Get events, reminders and replies on this device, even when the app is closed.",
                )}
            </p>
            <button
                type="button"
                className="button primary"
                disabled={busy}
                onClick={turnOn}
            >
                {t("Turn on")}
            </button>
            <button type="button" className="text-button" onClick={later}>
                {t("Later")}
            </button>
        </div>
    );
}

export function NotificationPanel({ api, feed, open }) {
    const locale = useLocale();
    const relative = (date) => {
        const minutes = Math.round((new Date(date) - Date.now()) / 60000);
        const format = new Intl.RelativeTimeFormat(
            { fr: "fr", ar: "ar-MA", en: "en" }[locale],
            { numeric: "auto" },
        );
        if (minutes === 0) return format.format(0, "second");
        if (Math.abs(minutes) < 60) return format.format(minutes, "minute");
        if (Math.abs(minutes) < 1440)
            return format.format(Math.round(minutes / 60), "hour");
        return format.format(Math.round(minutes / 1440), "day");
    };
    return (
        <div className="notification-panel">
            <PushSetting api={api} pushKey={feed.push_key} />
            <div className="notification-panel-head">
                <strong>
                    {feed.unread > 0
                        ? t("{count} unread", { count: feed.unread })
                        : t("All caught up")}
                </strong>
                {feed.unread > 0 && (
                    <button
                        type="button"
                        className="notification-read-all"
                        onClick={() => feed.markRead()}
                    >
                        <CheckCheck size={16} aria-hidden="true" />
                        {t("Mark all as read")}
                    </button>
                )}
            </div>
            {feed.notifications.length === 0 ? (
                <div className="notification-empty">
                    <Bell size={28} aria-hidden="true" />
                    <p>
                        {t(
                            "New events, reminders, stars and replies will appear here.",
                        )}
                    </p>
                </div>
            ) : (
                <ul className="notification-list">
                    {feed.notifications.map((item) => {
                        const Icon = icons[item.type] || Bell;
                        const text =
                            item.data.texts?.[locale] ||
                            item.data.texts?.fr ||
                            {};
                        return (
                            <li key={item.id}>
                                <button
                                    type="button"
                                    className={
                                        "notification-item" +
                                        (item.read_at ? "" : " is-unread")
                                    }
                                    onClick={() => {
                                        if (!item.read_at)
                                            feed.markRead(item.id);
                                        open(item.data.page);
                                    }}
                                >
                                    <span
                                        className={
                                            "notification-icon type-" +
                                            item.type.split(".")[0]
                                        }
                                        aria-hidden="true"
                                    >
                                        <Icon size={18} />
                                    </span>
                                    <span className="notification-text">
                                        <strong>{text.title}</strong>
                                        <span>{text.body}</span>
                                        <time dateTime={item.created_at}>
                                            {relative(item.created_at)}
                                        </time>
                                    </span>
                                    {!item.read_at && (
                                        <span
                                            className="notification-dot"
                                            aria-label={t("Unread")}
                                        />
                                    )}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}

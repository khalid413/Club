import React, { useSyncExternalStore } from "react";
import { Globe2 } from "lucide-react";
import { messages } from "./messages";

const supported = ["fr", "ar", "en"];
let language = "fr";
try {
    const stored = localStorage.getItem("club-language");
    if (supported.includes(stored)) language = stored;
} catch {
    /* Language switching still works when storage is unavailable. */
}
const listeners = new Set();
function applyLanguage() {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.title =
        language === "ar"
            ? "Club — ناديك، أقرب إليك"
            : language === "fr"
              ? "Club — Votre club, connecté"
              : "Club — Your club, connected";
}
applyLanguage();
export function setLanguage(value) {
    if (!supported.includes(value)) return;
    language = value;
    try {
        localStorage.setItem("club-language", value);
    } catch {
        /* Optional persistence. */
    }
    applyLanguage();
    listeners.forEach((listener) => listener());
}
export function useLocale() {
    return useSyncExternalStore(
        (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        () => language,
    );
}
export function localeTag() {
    return { fr: "fr-FR", ar: "ar-MA", en: "en-GB" }[language];
}
export function validationMessage(field, message) {
    const labels = {
        name: "Full name",
        email: "Email address",
        phone: "Phone number",
        photo: "Profile photo",
        password: "Password",
        login: "Email or phone number",
        title: "Event title",
        description: "Description",
        starts_at: "Date & time",
        capacity: "Capacity",
        cover: "Cover image",
        recipients: "Who’s invited?",
    };
    const label = t(labels[field.split(".")[0]] || "Member details");
    if (language === "en") return message;
    if (message.includes("already been taken"))
        return t("{field} is already in use.", { field: label });
    if (message.includes("required"))
        return t("{field} is required.", { field: label });
    const length = message.match(/at least (\d+) characters/);
    if (length)
        return t("{field} must contain at least {count} characters.", {
            field: label,
            count: length[1],
        });
    if (field === "photo")
        return t("Choose a JPG, PNG or WebP image under 4 MB.");
    return t("Please check {field}.", { field: label });
}
export function t(source, values = {}) {
    const text =
        language === "en"
            ? source
            : (messages[source]?.[language === "fr" ? 0 : 1] ?? source);
    return text.replace(/\{(\w+)\}/g, (match, key) =>
        values[key] === undefined ? match : String(values[key]),
    );
}
export function weekdays() {
    return Array.from({ length: 7 }, (_, day) =>
        new Intl.DateTimeFormat(localeTag(), {
            weekday: "short",
            timeZone: "UTC",
        }).format(new Date(Date.UTC(2026, 0, 5 + day))),
    );
}
export function LanguageSwitcher() {
    const selected = useLocale();
    return (
        <div className="language-switcher">
            <Globe2 size={14} />
            <select
                aria-label="Language / Langue / اللغة"
                value={selected}
                onChange={(event) => setLanguage(event.target.value)}
            >
                <option value="fr">FR · Français</option>
                <option value="ar">AR · العربية</option>
                <option value="en">EN · English</option>
            </select>
        </div>
    );
}

import React, {
    useEffect,
    useId,
    useRef,
    useState,
    useSyncExternalStore,
} from "react";
import { Check, ChevronDown } from "lucide-react";
/** Member-space strings: loaded on demand so the public website never downloads them. */
let messages = {};
export const loadMessages = () =>
    import("./messages").then((module) => {
        messages = module.messages;
    });
import "../css/language-menu.css";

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
            ? "فضاء العضو · Club Élite des Jeunes"
            : language === "fr"
              ? "Espace membre · Club Élite des Jeunes"
              : "Member space · Club Élite des Jeunes";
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
        current_password: "Current password",
        login: "Email or phone number",
        title: "Event title",
        description: "Description",
        starts_at: "Date & time",
        capacity: "Capacity",
        cover: "Cover image",
        recipients: "Who’s invited?",
        translations: "Website translations",
        captions: "Photo captions",
        slug: "Content address",
        position: "Display order",
        event_id: "Linked event",
        city: "City",
        founded_year: "Founding year",
        members_count: "Number of members",
        highlights: "Past highlights",
        socials: "Social networks",
        media: "Video or photo",
        amount: "Amount (DH)",
        paid_on: "Date",
        spent_on: "Date",
    };
    const label = t(labels[field.split(".")[0]] || "Member details");
    if (field === "media") {
        if (message.includes("failed to upload"))
            return t(
                "The file could not be uploaded. The server limits the size of uploads: ask your host to raise upload_max_filesize and post_max_size to 32M.",
            );
        if (message.includes("greater than") || message.includes("8 MB"))
            return t(
                "The file is too large. A video can be up to 25 MB and a photo up to 8 MB.",
            );
        if (message.includes("must be a file of type"))
            return t(
                "Choose an MP4 or WebM video, or a JPG, PNG or WebP photo.",
            );
    }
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
const languages = [
    { code: "fr", name: "Français", country: "France" },
    { code: "ar", name: "العربية", country: "Maroc" },
    { code: "en", name: "English", country: "United States" },
];
function Flag({ code }) {
    return (
        <svg className="locale-flag" viewBox="0 0 30 20" aria-hidden="true">
            {code === "fr" ? (
                <>
                    <path fill="#fff" d="M0 0h30v20H0z" />
                    <path fill="#002395" d="M0 0h10v20H0z" />
                    <path fill="#ed2939" d="M20 0h10v20H20z" />
                </>
            ) : code === "ar" ? (
                <>
                    <path fill="#c1272d" d="M0 0h30v20H0z" />
                    <path
                        d="m15 4 3.5 10.8-9.2-6.7h11.4l-9.2 6.7Z"
                        fill="none"
                        stroke="#006233"
                        strokeWidth="1.1"
                    />
                </>
            ) : (
                <>
                    <path fill="#fff" d="M0 0h30v20H0z" />
                    {Array.from({ length: 7 }, (_, i) => (
                        <path
                            key={i}
                            fill="#b22234"
                            d={"M0 " + (i * 40) / 13 + "h30v" + 20 / 13 + "H0z"}
                        />
                    ))}
                    <path fill="#3c3b6e" d="M0 0h13v11H0z" />
                    {Array.from({ length: 5 }, (_, r) =>
                        Array.from({ length: 6 }, (_, c) => (
                            <circle
                                key={r + "-" + c}
                                fill="#fff"
                                cx={1.2 + c * 2.1}
                                cy={1.2 + r * 2.1}
                                r=".45"
                            />
                        )),
                    )}
                </>
            )}
        </svg>
    );
}
export function LanguageSwitcher() {
    const selected = useLocale(),
        [open, setOpen] = useState(false),
        root = useRef(null),
        trigger = useRef(null),
        id = useId();
    useEffect(() => {
        if (!open) return;
        const outside = (event) => {
            if (!root.current?.contains(event.target)) setOpen(false);
        };
        document.addEventListener("pointerdown", outside);
        root.current.querySelector('[aria-checked="true"]')?.focus();
        return () => document.removeEventListener("pointerdown", outside);
    }, [open]);
    const close = () => {
        setOpen(false);
        trigger.current?.focus();
    };
    return (
        <div
            className="locale-picker"
            ref={root}
            onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
            }}
            onKeyDown={(e) => {
                if (e.key === "Escape") {
                    e.stopPropagation();
                    close();
                }
                if (
                    open &&
                    ["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)
                ) {
                    e.preventDefault();
                    const items = [
                        ...root.current.querySelectorAll(
                            '[role="menuitemradio"]',
                        ),
                    ];
                    const index = items.indexOf(document.activeElement);
                    items[
                        e.key === "Home"
                            ? 0
                            : e.key === "End"
                              ? 2
                              : (index + (e.key === "ArrowDown" ? 1 : 2)) % 3
                    ]?.focus();
                }
            }}
        >
            <button
                type="button"
                className="locale-trigger"
                ref={trigger}
                aria-label="Language / Langue / اللغة"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls={id}
                onClick={() => setOpen(!open)}
                onKeyDown={(e) => {
                    if (!open && ["ArrowDown", "ArrowUp"].includes(e.key)) {
                        e.preventDefault();
                        setOpen(true);
                    }
                }}
            >
                <Flag code={selected} />
                <span>{selected.toUpperCase()}</span>
                <ChevronDown size={14} />
            </button>
            {open && (
                <div
                    className="locale-menu"
                    role="menu"
                    id={id}
                    aria-label="Language / Langue / اللغة"
                >
                    {languages.map(({ code, name, country }) => (
                        <button
                            key={code}
                            type="button"
                            role="menuitemradio"
                            aria-checked={selected === code}
                            lang={code}
                            onClick={() => {
                                setLanguage(code);
                                close();
                            }}
                        >
                            <Flag code={code} />
                            <span
                                className="locale-name"
                                dir={code === "ar" ? "rtl" : "ltr"}
                            >
                                {name}
                                <small>{country}</small>
                            </span>
                            {selected === code && <Check size={16} />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

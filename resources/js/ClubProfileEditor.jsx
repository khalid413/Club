import React, { useEffect, useRef, useState } from "react";
import {
    ArrowDown,
    ArrowUp,
    CalendarDays,
    Check,
    ImagePlus,
    MapPin,
    Plus,
    Trash2,
    Users,
} from "lucide-react";
import { useLocale } from "./i18n";
import { siteText } from "./siteWords";

const langs = ["fr", "ar", "en"];
const languageNames = { fr: "Français", ar: "العربية", en: "English" };
const maxHighlights = 6;
const blankTexts = () => ({ fr: "", ar: "", en: "" });
const blankProfile = () => ({
    city: blankTexts(),
    address: blankTexts(),
    map_url: "",
    founded_year: "",
    members_count: "",
    highlights: [],
    socials: { whatsapp: "", instagram: "", facebook: "" },
});

/** Shows a stored WhatsApp number (212…) the way people type it in Morocco (07…). */
const localPhone = (number) =>
    number && number.startsWith("212") && number.length === 12
        ? "0" + number.slice(3)
        : number || "";

/**
 * Normalises the stored profile into controlled form values (no nulls).
 */
function toForm(profile) {
    const base = blankProfile();
    if (!profile) return base;
    return {
        city: { ...base.city, ...clean(profile.city) },
        address: { ...base.address, ...clean(profile.address) },
        map_url: profile.map_url || "",
        founded_year: profile.founded_year ?? "",
        members_count: profile.members_count ?? "",
        highlights: (profile.highlights || []).map((item) => ({
            key: crypto.randomUUID(),
            date: item.date || "",
            photo: item.photo || "",
            title: { ...blankTexts(), ...clean(item.title) },
            summary: { ...blankTexts(), ...clean(item.summary) },
        })),
        socials: {
            whatsapp: localPhone(profile.socials?.whatsapp),
            instagram: profile.socials?.instagram || "",
            facebook: profile.socials?.facebook || "",
        },
    };
}
function clean(texts = {}) {
    return Object.fromEntries(
        Object.entries(texts || {}).map(([key, value]) => [key, value ?? ""]),
    );
}

const photoTypes = ["image/jpeg", "image/png", "image/webp"];
const photoLimit = 5 * 1024 * 1024;

/**
 * The optional photo of one highlight: uploaded at once, shown in the timeline once the
 * highlights are saved.
 */
function HighlightPhoto({ api, item, tr, onChange }) {
    const input = useRef(null);
    const [busy, setBusy] = useState(false),
        [error, setError] = useState("");
    const shown = item.preview || item.photo;

    async function choose(event) {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        setError("");
        if (!photoTypes.includes(file.type)) {
            setError(tr("Choose a JPG, PNG or WebP photo."));
            return;
        }
        if (file.size > photoLimit) {
            setError(tr("The photo must be 5 MB or smaller."));
            return;
        }
        setBusy(true);
        try {
            const body = new FormData();
            body.append("photo", file);
            const saved = await api("admin/site/highlight-photo", {
                method: "POST",
                body,
            });
            onChange({
                photo: saved.photo,
                preview: URL.createObjectURL(file),
            });
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="highlight-photo">
            {shown ? (
                <img src={shown} alt="" />
            ) : (
                <span className="highlight-photo-empty" aria-hidden="true">
                    <ImagePlus size={22} />
                </span>
            )}
            <div>
                <p>{tr("Photo")}</p>
                <div className="highlight-photo-actions">
                    <button
                        type="button"
                        className="button secondary"
                        disabled={busy}
                        onClick={() => input.current?.click()}
                    >
                        <ImagePlus size={16} aria-hidden="true" />
                        {busy
                            ? tr("Uploading…")
                            : tr(shown ? "Replace the photo" : "Add a photo")}
                    </button>
                    {shown && (
                        <button
                            type="button"
                            className="button secondary"
                            disabled={busy}
                            onClick={() => onChange({ photo: "", preview: "" })}
                        >
                            <Trash2 size={16} aria-hidden="true" />
                            {tr("Remove")}
                        </button>
                    )}
                    <input
                        ref={input}
                        type="file"
                        accept={photoTypes.join(",")}
                        hidden
                        onChange={choose}
                    />
                </div>
                {error && (
                    <small className="error" role="alert">
                        {error}
                    </small>
                )}
            </div>
        </div>
    );
}

export default function ClubProfileEditor({
    api,
    profile,
    activeMembers,
    onSaved,
    part = "general",
}) {
    const locale = useLocale(),
        tr = (key) => siteText(locale, key);
    const [form, setForm] = useState(() => toForm(profile)),
        [lang, setLang] = useState(locale),
        [busy, setBusy] = useState(false),
        [dirty, setDirty] = useState(false),
        [error, setError] = useState(""),
        [notice, setNotice] = useState("");
    useEffect(() => {
        if (!dirty) setForm(toForm(profile));
    }, [profile]);
    const change = (next) => {
        setForm(next);
        setDirty(true);
        setNotice("");
    };
    const setHighlight = (index, patch) =>
        change({
            ...form,
            highlights: form.highlights.map((item, i) =>
                i === index ? { ...item, ...patch } : item,
            ),
        });
    const moveHighlight = (index, offset) => {
        const highlights = [...form.highlights];
        const [item] = highlights.splice(index, 1);
        highlights.splice(index + offset, 0, item);
        change({ ...form, highlights });
    };
    const missingIn = (l) =>
        form.highlights.some((item) => !item.title[l]?.trim());
    async function save(e) {
        e.preventDefault();
        if (busy) return;
        setError("");
        setNotice("");
        const missing = langs.find(missingIn);
        if (missing) {
            setLang(missing);
            setError(
                tr(
                    "Give each highlight a title in French, Arabic and English.",
                ),
            );
            return;
        }
        setBusy(true);
        try {
            const number = (value) =>
                value === "" || value === null ? null : Number(value);
            const saved = await api("admin/site/profile", {
                method: "PUT",
                body: {
                    city: form.city,
                    address: form.address,
                    map_url: form.map_url || null,
                    founded_year: number(form.founded_year),
                    members_count: number(form.members_count),
                    socials: {
                        whatsapp: form.socials.whatsapp || null,
                        instagram: form.socials.instagram || null,
                        facebook: form.socials.facebook || null,
                    },
                    highlights: form.highlights.map((item) => ({
                        date: item.date || null,
                        photo: item.photo || null,
                        title: item.title,
                        summary: item.summary,
                    })),
                },
            });
            setDirty(false);
            setForm(toForm(saved));
            setNotice(tr("Club information saved. It is now on the website."));
            onSaved?.(saved);
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    const previewCity =
        form.city[locale]?.trim() || form.city.fr?.trim() || tr("City");
    const formatDate = (date) =>
        date
            ? new Date(date + "T12:00:00").toLocaleDateString(
                  { fr: "fr-FR", ar: "ar-MA", en: "en-GB" }[locale],
                  { month: "long", year: "numeric" },
              )
            : tr("No date");
    return (
        <section className="site-admin-section" id="club-profile">
            <header className="site-admin-section-head">
                <span className="site-admin-index" aria-hidden="true">
                    01
                </span>
                <div>
                    <h2>
                        {tr(
                            part === "highlights"
                                ? "What the club has done"
                                : "Club information",
                        )}
                    </h2>
                    <p>
                        {tr(
                            part === "highlights"
                                ? "Moments shown in the timeline on the home and About pages. Leave the list empty to hide the section."
                                : "These facts appear on the home page and the About page. Leave a field empty to hide it.",
                        )}
                    </p>
                </div>
            </header>
            <form className="club-profile" onSubmit={save} noValidate>
                <div className="club-profile-main">
                    {part !== "highlights" && (
                        <>
                            <fieldset className="site-admin-card">
                                <legend>{tr("Key facts")}</legend>
                                <div className="club-facts-grid">
                                    <label>
                                        {tr("Founding year")}
                                        <input
                                            type="number"
                                            inputMode="numeric"
                                            min={1900}
                                            max={new Date().getFullYear()}
                                            placeholder="2019"
                                            value={form.founded_year}
                                            onChange={(e) =>
                                                change({
                                                    ...form,
                                                    founded_year:
                                                        e.target.value,
                                                })
                                            }
                                        />
                                    </label>
                                    <label>
                                        {tr("Number of members")}
                                        <input
                                            type="number"
                                            inputMode="numeric"
                                            min={0}
                                            placeholder="120"
                                            value={form.members_count}
                                            onChange={(e) =>
                                                change({
                                                    ...form,
                                                    members_count:
                                                        e.target.value,
                                                })
                                            }
                                        />
                                    </label>
                                </div>
                                {activeMembers !== undefined && (
                                    <p className="club-facts-hint">
                                        <Users size={15} aria-hidden="true" />
                                        <span>
                                            {tr(
                                                "Active accounts in the member space:",
                                            )}{" "}
                                            <strong>{activeMembers}</strong>
                                        </span>
                                        <button
                                            type="button"
                                            className="site-admin-link"
                                            onClick={() =>
                                                change({
                                                    ...form,
                                                    members_count:
                                                        activeMembers,
                                                })
                                            }
                                        >
                                            {tr("Use this number")}
                                        </button>
                                    </p>
                                )}
                                <div className="club-city-grid">
                                    {langs.map((l) => (
                                        <label key={l}>
                                            <span>
                                                {tr("City or neighbourhood")}{" "}
                                                <small>
                                                    {languageNames[l]}
                                                </small>
                                            </span>
                                            <input
                                                maxLength={120}
                                                dir={l === "ar" ? "rtl" : "ltr"}
                                                placeholder={
                                                    {
                                                        fr: "Tanger",
                                                        ar: "طنجة",
                                                        en: "Tangier",
                                                    }[l]
                                                }
                                                value={form.city[l]}
                                                onChange={(e) =>
                                                    change({
                                                        ...form,
                                                        city: {
                                                            ...form.city,
                                                            [l]: e.target.value,
                                                        },
                                                    })
                                                }
                                            />
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                            <fieldset className="site-admin-card">
                                <legend>{tr("Location")}</legend>
                                <p className="site-admin-help">
                                    {tr(
                                        "Shown on the Contact page in the “Come see us” card. Leave a field empty to hide it.",
                                    )}
                                </p>
                                <div className="club-city-grid">
                                    {langs.map((l) => (
                                        <label key={l}>
                                            <span>
                                                {tr("Address or directions")}{" "}
                                                <small>
                                                    {languageNames[l]}
                                                </small>
                                            </span>
                                            <input
                                                maxLength={200}
                                                dir={l === "ar" ? "rtl" : "ltr"}
                                                placeholder={
                                                    {
                                                        fr: "Maison des jeunes, Dakhla",
                                                        ar: "دار الشباب، الداخلة",
                                                        en: "Youth house, Dakhla",
                                                    }[l]
                                                }
                                                value={form.address[l]}
                                                onChange={(e) =>
                                                    change({
                                                        ...form,
                                                        address: {
                                                            ...form.address,
                                                            [l]: e.target.value,
                                                        },
                                                    })
                                                }
                                            />
                                        </label>
                                    ))}
                                </div>
                                <label className="club-map-link">
                                    {tr("Map link")}
                                    <input
                                        type="url"
                                        dir="ltr"
                                        inputMode="url"
                                        maxLength={500}
                                        placeholder="https://maps.app.goo.gl/…"
                                        value={form.map_url}
                                        onChange={(e) =>
                                            change({
                                                ...form,
                                                map_url: e.target.value,
                                            })
                                        }
                                    />
                                    <small>
                                        {tr(
                                            "Paste a Google Maps link to add a “View on the map” button.",
                                        )}
                                    </small>
                                </label>
                            </fieldset>
                            <fieldset className="site-admin-card">
                                <legend>{tr("Social networks")}</legend>
                                <p className="site-admin-help">
                                    {tr(
                                        "Shown on the side of every public page with a QR code, on the Contact page and in the footer. Leave a field empty to hide it.",
                                    )}
                                </p>
                                <div className="club-social-grid">
                                    {[
                                        [
                                            "whatsapp",
                                            "WhatsApp",
                                            "tel",
                                            "0788726159",
                                        ],
                                        [
                                            "instagram",
                                            "Instagram",
                                            "url",
                                            "https://www.instagram.com/…",
                                        ],
                                        [
                                            "facebook",
                                            "Facebook",
                                            "url",
                                            "https://www.facebook.com/…",
                                        ],
                                    ].map(([key, label, type, placeholder]) => (
                                        <label key={key}>
                                            {label}
                                            <input
                                                type={type}
                                                dir="ltr"
                                                inputMode={
                                                    type === "tel"
                                                        ? "tel"
                                                        : "url"
                                                }
                                                placeholder={placeholder}
                                                maxLength={300}
                                                value={form.socials[key]}
                                                onChange={(e) =>
                                                    change({
                                                        ...form,
                                                        socials: {
                                                            ...form.socials,
                                                            [key]: e.target
                                                                .value,
                                                        },
                                                    })
                                                }
                                            />
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                        </>
                    )}
                    {part === "highlights" && (
                        <fieldset className="site-admin-card">
                            <legend>{tr("Past highlights")}</legend>
                            <p className="site-admin-help">
                                {tr(
                                    "Up to six moments the club is proud of. They are shown in this order.",
                                )}
                            </p>
                            {form.highlights.length > 0 && (
                                <div
                                    className="site-admin-languages"
                                    role="group"
                                    aria-label={tr("Language")}
                                >
                                    {langs.map((l) => (
                                        <button
                                            type="button"
                                            key={l}
                                            aria-pressed={lang === l}
                                            onClick={() => setLang(l)}
                                        >
                                            {languageNames[l]}
                                            <span
                                                className={
                                                    "language-state " +
                                                    (missingIn(l)
                                                        ? "is-missing"
                                                        : "is-complete")
                                                }
                                                aria-hidden="true"
                                            />
                                        </button>
                                    ))}
                                </div>
                            )}
                            <ol className="highlight-editor-list">
                                {form.highlights.map((item, index) => (
                                    <li
                                        className="highlight-editor"
                                        key={item.key}
                                    >
                                        <div className="highlight-editor-bar">
                                            <span className="highlight-number">
                                                {String(index + 1).padStart(
                                                    2,
                                                    "0",
                                                )}
                                            </span>
                                            <div className="highlight-editor-tools">
                                                <button
                                                    type="button"
                                                    disabled={index === 0}
                                                    onClick={() =>
                                                        moveHighlight(index, -1)
                                                    }
                                                    aria-label={tr("Move up")}
                                                >
                                                    <ArrowUp size={16} />
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={
                                                        index ===
                                                        form.highlights.length -
                                                            1
                                                    }
                                                    onClick={() =>
                                                        moveHighlight(index, 1)
                                                    }
                                                    aria-label={tr("Move down")}
                                                >
                                                    <ArrowDown size={16} />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="is-danger"
                                                    onClick={() =>
                                                        change({
                                                            ...form,
                                                            highlights:
                                                                form.highlights.filter(
                                                                    (_, i) =>
                                                                        i !==
                                                                        index,
                                                                ),
                                                        })
                                                    }
                                                    aria-label={tr(
                                                        "Remove this highlight",
                                                    )}
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </div>
                                        <div className="highlight-editor-fields">
                                            <HighlightPhoto
                                                api={api}
                                                item={item}
                                                tr={tr}
                                                onChange={(patch) =>
                                                    setHighlight(index, patch)
                                                }
                                            />
                                            <label className="highlight-date">
                                                {tr("Date")}
                                                <input
                                                    type="date"
                                                    max={new Date()
                                                        .toISOString()
                                                        .slice(0, 10)}
                                                    value={item.date}
                                                    onChange={(e) =>
                                                        setHighlight(index, {
                                                            date: e.target
                                                                .value,
                                                        })
                                                    }
                                                />
                                            </label>
                                            <label>
                                                {tr("Title")}
                                                <input
                                                    maxLength={160}
                                                    dir={
                                                        lang === "ar"
                                                            ? "rtl"
                                                            : "ltr"
                                                    }
                                                    value={item.title[lang]}
                                                    onChange={(e) =>
                                                        setHighlight(index, {
                                                            title: {
                                                                ...item.title,
                                                                [lang]: e.target
                                                                    .value,
                                                            },
                                                        })
                                                    }
                                                />
                                            </label>
                                            <label className="highlight-summary">
                                                {tr("What happened")}
                                                <textarea
                                                    rows={2}
                                                    maxLength={400}
                                                    dir={
                                                        lang === "ar"
                                                            ? "rtl"
                                                            : "ltr"
                                                    }
                                                    value={item.summary[lang]}
                                                    onChange={(e) =>
                                                        setHighlight(index, {
                                                            summary: {
                                                                ...item.summary,
                                                                [lang]: e.target
                                                                    .value,
                                                            },
                                                        })
                                                    }
                                                />
                                            </label>
                                        </div>
                                    </li>
                                ))}
                            </ol>
                            {!form.highlights.length && (
                                <p className="site-admin-empty">
                                    {tr(
                                        "No highlights yet. Add a workshop, a forum or a trip the club has organised.",
                                    )}
                                </p>
                            )}
                            <button
                                type="button"
                                className="site-admin-add"
                                disabled={
                                    form.highlights.length >= maxHighlights
                                }
                                onClick={() =>
                                    change({
                                        ...form,
                                        highlights: [
                                            ...form.highlights,
                                            {
                                                key: crypto.randomUUID(),
                                                date: "",
                                                photo: "",
                                                title: blankTexts(),
                                                summary: blankTexts(),
                                            },
                                        ],
                                    })
                                }
                            >
                                <Plus size={17} />
                                {form.highlights.length >= maxHighlights
                                    ? tr("Six highlights maximum")
                                    : tr("Add a highlight")}
                            </button>
                        </fieldset>
                    )}
                </div>
                <aside
                    className="club-profile-preview"
                    aria-label={tr("Website preview")}
                >
                    <p className="site-admin-overline">
                        {tr("Website preview")}
                    </p>
                    {part !== "highlights" && (
                        <div className="club-preview-band">
                            <div>
                                <MapPin size={16} aria-hidden="true" />
                                <span>
                                    <small>{tr("City")}</small>
                                    {previewCity}
                                </span>
                            </div>
                            <div>
                                <CalendarDays size={16} aria-hidden="true" />
                                <span>
                                    <small>{tr("Since")}</small>
                                    {form.founded_year || "—"}
                                </span>
                            </div>
                            <div>
                                <Users size={16} aria-hidden="true" />
                                <span>
                                    <small>{tr("Members")}</small>
                                    {form.members_count === ""
                                        ? "—"
                                        : Number(
                                              form.members_count,
                                          ).toLocaleString(
                                              {
                                                  fr: "fr-FR",
                                                  ar: "ar-MA",
                                                  en: "en-GB",
                                              }[locale],
                                          )}
                                </span>
                            </div>
                        </div>
                    )}
                    {part === "highlights" && (
                        <ol className="club-preview-timeline">
                            {form.highlights.slice(0, 3).map((item) => (
                                <li key={item.key}>
                                    <small>{formatDate(item.date)}</small>
                                    <strong>
                                        {item.title[locale] ||
                                            item.title.fr ||
                                            tr("Title")}
                                    </strong>
                                </li>
                            ))}
                            {!form.highlights.length && (
                                <li className="is-placeholder">
                                    <small>{tr("No date")}</small>
                                    <strong>
                                        {tr("Your first highlight")}
                                    </strong>
                                </li>
                            )}
                        </ol>
                    )}
                </aside>
                <div className="site-admin-savebar">
                    <div aria-live="polite">
                        {error ? (
                            <span className="site-admin-error">{error}</span>
                        ) : notice ? (
                            <span className="site-admin-saved">
                                <Check size={16} aria-hidden="true" />
                                {notice}
                            </span>
                        ) : dirty ? (
                            <span>{tr("You have unsaved changes.")}</span>
                        ) : (
                            <span className="muted">
                                {tr("Everything is up to date.")}
                            </span>
                        )}
                    </div>
                    <button className="button primary" disabled={busy}>
                        {busy ? tr("Saving…") : tr("Save club information")}
                    </button>
                </div>
            </form>
        </section>
    );
}

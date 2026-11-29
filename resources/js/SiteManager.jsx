import React, { useEffect, useState } from "react";
import TeamManager from "./TeamManager";
import { Plus, ImagePlus, Globe2, Pencil, Trash2 } from "lucide-react";
import { useLocale } from "./i18n";
import { siteText, contentUrl } from "./siteWords";

const locales = ["fr", "ar", "en"];
const kinds = {
    page: "Page",
    program: "Program",
    activity: "Activity",
    album: "Album",
    news: "Article",
    achievement: "Achievement",
    team: "Team member",
    "about-section": "About section",
};
const blank = () => ({
    kind: "news",
    slug: "",
    published: false,
    position: 0,
    starts_at: "",
    event_id: "",
    translations: Object.fromEntries(
        locales.map((locale) => [locale, { title: "", summary: "", body: "" }]),
    ),
});
const clubInput = (value) => {
    if (!value) return "";
    const parts = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Africa/Casablanca",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
    }).format(new Date(value));
    return parts.replace(" ", "T");
};
export default function SiteManager({ api, Modal }) {
    const locale = useLocale(),
        tr = (key) => siteText(locale, key);
    const [data, setData] = useState({ contents: [], contact: {}, events: [] }),
        [form, setForm] = useState(null),
        [editLocale, setEditLocale] = useState("fr"),
        [tab, setTab] = useState("Content"),
        [kind, setKind] = useState("all"),
        [busy, setBusy] = useState(false),
        [error, setError] = useState(""),
        [notice, setNotice] = useState(""),
        [pending, setPending] = useState(null),
        [photo, setPhoto] = useState(null),
        [captions, setCaptions] = useState({ fr: "", ar: "", en: "" }),
        [cover, setCover] = useState(true),
        [fileKey, setFileKey] = useState(0);
    async function load() {
        const result = await api("admin/site");
        setData(result);
        return result;
    }
    useEffect(() => {
        load().catch((e) => setError(e.message));
    }, []);
    function edit(record) {
        setForm({
            ...record,
            starts_at: clubInput(record.starts_at),
            event_id: record.event_id || "",
        });
        setError("");
        setNotice("");
        setPhoto(null);
        setCaptions(
            Object.fromEntries(
                locales.map((lang) => [
                    lang,
                    record.translations[lang]?.title || "",
                ]),
            ),
        );
        setFileKey((k) => k + 1);
    }
    async function run(work) {
        if (busy) return;
        setBusy(true);
        setError("");
        setNotice("");
        try {
            await work();
            setNotice(tr("Saved."));
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    async function save(event) {
        event.preventDefault();
        await run(async () => {
            const result = await api(
                `admin/site/content${form.id ? "/" + form.id : ""}`,
                {
                    method: form.id ? "PATCH" : "POST",
                    body: {
                        kind: form.kind,
                        slug: form.slug,
                        published: form.published,
                        position: Number(form.position),
                        starts_at: form.starts_at || null,
                        event_id: form.event_id || null,
                        translations: form.translations,
                    },
                },
            );
            const next = await load();
            edit(next.contents.find((c) => c.id === result.id));
        });
    }
    function updateTranslation(field, value) {
        setForm({
            ...form,
            translations: {
                ...form.translations,
                [editLocale]: {
                    ...form.translations[editLocale],
                    [field]: value,
                },
            },
        });
    }
    const selectedPhotos =
        data.contents.find((c) => c.id === form?.id)?.photos || [];
    return (
        <div className="site-manager">
            <p className="muted">
                {tr(
                    "Only events open to everyone, without a capacity limit or selected invitees, appear automatically in Activities. Manage them in Events.",
                )}
            </p>
            <div className="community-actions site-manager-toolbar">
                <a
                    className="button secondary"
                    href="/"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    <Globe2 size={17} />
                    {tr("View website")}
                </a>
                {["Content", "About", "Team members", "Settings"].map(
                    (name) => (
                        <button
                            key={name}
                            className={`button ${tab === name ? "primary" : "secondary"}`}
                            onClick={() => {
                                setTab(name);
                                setForm(null);
                                setKind("all");
                            }}
                        >
                            {tr(name)}
                        </button>
                    ),
                )}
                {tab !== "Team members" && (
                    <>
                        <button
                            className="button primary"
                            onClick={() => {
                                if (tab === "About" || tab === "Team members") {
                                    setTab("Team members");
                                    return;
                                }
                                setTab("Content");
                                setForm(
                                    tab === "About"
                                        ? {
                                              ...blank(),
                                              kind: "team",
                                              slug:
                                                  "member-" +
                                                  crypto.randomUUID(),
                                          }
                                        : blank(),
                                );
                                setNotice("");
                                setError("");
                                setPhoto(null);
                                setFileKey((k) => k + 1);
                            }}
                        >
                            <Plus size={17} />
                            {tr(
                                tab === "About" || tab === "Team members"
                                    ? "Manage team members"
                                    : "New content",
                            )}
                        </button>
                    </>
                )}
            </div>
            {error && (
                <div className="error" role="alert">
                    {error}
                </div>
            )}
            {notice && (
                <p className="site-manager-notice" role="status">
                    {notice}
                </p>
            )}
            {tab === "Team members" ? (
                <TeamManager {...{ api, data, load, Modal }} />
            ) : tab !== "Settings" ? (
                <div className="site-editor-grid">
                    <section className="panel community-card site-content-list">
                        <label className="site-editor-filter">
                            {tr("Content")}
                            <select
                                aria-label={tr("Content")}
                                value={kind}
                                onChange={(e) => setKind(e.target.value)}
                            >
                                <option value="all">{tr("All")}</option>
                                {Object.entries(kinds)
                                    .filter(([key]) =>
                                        tab === "About"
                                            ? [
                                                  "team",
                                                  "about-section",
                                                  "page",
                                              ].includes(key)
                                            : ![
                                                  "team",
                                                  "about-section",
                                              ].includes(key),
                                    )
                                    .map(([key, label]) => (
                                        <option key={key} value={key}>
                                            {tr(label)}
                                        </option>
                                    ))}
                            </select>
                        </label>
                        {data.contents
                            .filter((c) =>
                                tab === "About"
                                    ? ["about-section"].includes(c.kind) ||
                                      (c.kind === "page" && c.slug === "about")
                                    : !["team", "about-section"].includes(
                                          c.kind,
                                      ) &&
                                      (kind === "all" || c.kind === kind),
                            )
                            .filter((c) => kind === "all" || c.kind === kind)
                            .map((record) => (
                                <button
                                    key={record.id}
                                    className={`site-content-item ${form?.id === record.id ? "selected" : ""}`}
                                    onClick={() => edit(record)}
                                >
                                    <span>
                                        <small>
                                            {tr(kinds[record.kind])} ·{" "}
                                            {tr(
                                                record.published
                                                    ? "Published"
                                                    : "Draft",
                                            )}
                                        </small>
                                        <strong>
                                            {record.translations[locale]
                                                ?.title || record.slug}
                                        </strong>
                                    </span>
                                    <Pencil size={16} />
                                </button>
                            ))}
                    </section>
                    <section className="panel community-card">
                        {!form ? (
                            <div className="site-editor-welcome">
                                <Globe2 size={40} />
                                <h2>{tr("Public website")}</h2>
                                <p>
                                    {tr(
                                        "Manage your public pages, albums and publications in three languages.",
                                    )}
                                </p>
                            </div>
                        ) : (
                            <>
                                <form
                                    onSubmit={save}
                                    className="community-form"
                                >
                                    <div className="community-actions">
                                        <h2>
                                            {tr(
                                                form.id
                                                    ? "Edit"
                                                    : "New content",
                                            )}
                                        </h2>
                                        {form.id && form.published && (
                                            <a
                                                className="button secondary small"
                                                href={contentUrl(form)}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            >
                                                {tr("Preview")}
                                            </a>
                                        )}
                                    </div>
                                    <div className="site-editor-row">
                                        <label>
                                            {tr("Content")}
                                            <select
                                                value={form.kind}
                                                disabled={Boolean(form.id)}
                                                onChange={(e) =>
                                                    setForm({
                                                        ...form,
                                                        kind: e.target.value,
                                                    })
                                                }
                                            >
                                                {Object.entries(kinds)
                                                    .filter(
                                                        ([key]) =>
                                                            form.id ||
                                                            ![
                                                                "page",
                                                                "team",
                                                                "about-section",
                                                            ].includes(key),
                                                    )
                                                    .map(([key, label]) => (
                                                        <option
                                                            key={key}
                                                            value={key}
                                                        >
                                                            {tr(label)}
                                                        </option>
                                                    ))}
                                            </select>
                                        </label>
                                        <label>
                                            {tr("Slug")}
                                            <input
                                                required
                                                disabled={Boolean(form.id)}
                                                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                                                maxLength={150}
                                                value={form.slug}
                                                onChange={(e) =>
                                                    setForm({
                                                        ...form,
                                                        slug: e.target.value,
                                                    })
                                                }
                                                dir="ltr"
                                            />
                                        </label>
                                        <label>
                                            {tr("Display order")}
                                            <input
                                                type="number"
                                                min="0"
                                                max="10000"
                                                required
                                                value={form.position}
                                                onChange={(e) =>
                                                    setForm({
                                                        ...form,
                                                        position:
                                                            e.target.value,
                                                    })
                                                }
                                            />
                                        </label>
                                    </div>
                                    <div
                                        className="site-language-tabs"
                                        role="group"
                                        aria-label={tr("Content")}
                                    >
                                        {locales.map((lang) => (
                                            <button
                                                type="button"
                                                key={lang}
                                                aria-pressed={
                                                    editLocale === lang
                                                }
                                                onClick={() =>
                                                    setEditLocale(lang)
                                                }
                                            >
                                                {
                                                    {
                                                        fr: "Français",
                                                        ar: "العربية",
                                                        en: "English",
                                                    }[lang]
                                                }
                                            </button>
                                        ))}
                                    </div>
                                    <p className="muted">
                                        {tr(
                                            "Translations are required in all three languages before publication.",
                                        )}
                                    </p>
                                    <label>
                                        {tr(
                                            form.kind === "team"
                                                ? "Name"
                                                : "Title",
                                        )}
                                        <input
                                            maxLength={180}
                                            value={
                                                form.translations[editLocale]
                                                    ?.title || ""
                                            }
                                            onChange={(e) =>
                                                updateTranslation(
                                                    "title",
                                                    e.target.value,
                                                )
                                            }
                                            dir={
                                                editLocale === "ar"
                                                    ? "rtl"
                                                    : "ltr"
                                            }
                                        />
                                    </label>
                                    <label>
                                        {tr(
                                            form.kind === "team"
                                                ? "Role"
                                                : "Summary",
                                        )}
                                        <textarea
                                            rows={3}
                                            maxLength={700}
                                            value={
                                                form.translations[editLocale]
                                                    ?.summary || ""
                                            }
                                            onChange={(e) =>
                                                updateTranslation(
                                                    "summary",
                                                    e.target.value,
                                                )
                                            }
                                            dir={
                                                editLocale === "ar"
                                                    ? "rtl"
                                                    : "ltr"
                                            }
                                        />
                                    </label>
                                    {!(
                                        form.kind === "page" &&
                                        form.slug === "about"
                                    ) && (
                                        <>
                                            <label>
                                                {tr(
                                                    form.kind === "team"
                                                        ? "Short description"
                                                        : "Body",
                                                )}
                                                <textarea
                                                    rows={9}
                                                    maxLength={30000}
                                                    value={
                                                        form.translations[
                                                            editLocale
                                                        ]?.body || ""
                                                    }
                                                    onChange={(e) =>
                                                        updateTranslation(
                                                            "body",
                                                            e.target.value,
                                                        )
                                                    }
                                                    dir={
                                                        editLocale === "ar"
                                                            ? "rtl"
                                                            : "ltr"
                                                    }
                                                />
                                            </label>
                                        </>
                                    )}
                                    {form.kind === "activity" && (
                                        <>
                                            <label>
                                                {tr("Date")}
                                                <input
                                                    type="datetime-local"
                                                    value={form.starts_at}
                                                    onChange={(e) =>
                                                        setForm({
                                                            ...form,
                                                            starts_at:
                                                                e.target.value,
                                                        })
                                                    }
                                                />
                                            </label>
                                            <small>
                                                {tr(
                                                    "Dates use club time (Africa/Casablanca).",
                                                )}
                                            </small>
                                            <label>
                                                {tr("Linked event")}
                                                <select
                                                    value={form.event_id}
                                                    onChange={(e) =>
                                                        setForm({
                                                            ...form,
                                                            event_id:
                                                                e.target.value,
                                                        })
                                                    }
                                                >
                                                    <option value="">
                                                        {tr("None")}
                                                    </option>
                                                    {data.events.map(
                                                        (event) => (
                                                            <option
                                                                key={event.id}
                                                                value={event.id}
                                                            >
                                                                {event.title}
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                            </label>
                                        </>
                                    )}
                                    <label className="check-option">
                                        <input
                                            type="checkbox"
                                            checked={form.published}
                                            disabled={form.kind === "page"}
                                            onChange={(e) =>
                                                setForm({
                                                    ...form,
                                                    published: e.target.checked,
                                                })
                                            }
                                        />
                                        {tr("Publish")}
                                    </label>
                                    <div className="community-actions">
                                        <button
                                            disabled={busy}
                                            className="button primary"
                                        >
                                            {tr("Save")}
                                        </button>
                                        {form.id && form.kind !== "page" && (
                                            <button
                                                type="button"
                                                disabled={busy}
                                                className="button destructive"
                                                onClick={() =>
                                                    setPending({
                                                        type: "content",
                                                        id: form.id,
                                                    })
                                                }
                                            >
                                                <Trash2 size={16} />
                                                {tr("Delete")}
                                            </button>
                                        )}
                                    </div>
                                </form>
                                {form.kind !== "about-section" && (
                                    <section className="site-media-editor">
                                        <h3>{tr("Media")}</h3>
                                        {form.id ? (
                                            <>
                                                <div className="site-media-grid">
                                                    {selectedPhotos.map((p) => (
                                                        <div key={p.id}>
                                                            <img
                                                                src={p.url}
                                                                alt={
                                                                    p.captions[
                                                                        locale
                                                                    ]
                                                                }
                                                            />
                                                            <button
                                                                className="button secondary small"
                                                                disabled={busy}
                                                                onClick={() =>
                                                                    setPending({
                                                                        type: "photo",
                                                                        id: p.id,
                                                                        content:
                                                                            form.id,
                                                                    })
                                                                }
                                                            >
                                                                {tr("Delete")}
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                                <form
                                                    className="community-form"
                                                    onSubmit={(e) => {
                                                        e.preventDefault();
                                                        run(async () => {
                                                            const body =
                                                                new FormData();
                                                            body.append(
                                                                "photo",
                                                                photo,
                                                            );
                                                            locales.forEach(
                                                                (lang) =>
                                                                    body.append(
                                                                        `captions[${lang}]`,
                                                                        captions[
                                                                            lang
                                                                        ],
                                                                    ),
                                                            );
                                                            body.append(
                                                                "cover",
                                                                cover
                                                                    ? "1"
                                                                    : "0",
                                                            );
                                                            await api(
                                                                `admin/site/content/${form.id}/photos`,
                                                                {
                                                                    method: "POST",
                                                                    body,
                                                                },
                                                            );
                                                            setPhoto(null);
                                                            setFileKey(
                                                                (k) => k + 1,
                                                            );
                                                            await load();
                                                        });
                                                    }}
                                                >
                                                    <label>
                                                        {tr("Upload photo")}
                                                        <input
                                                            key={fileKey}
                                                            type="file"
                                                            accept="image/png,image/jpeg,image/webp"
                                                            required
                                                            onChange={(e) =>
                                                                setPhoto(
                                                                    e.target
                                                                        .files[0],
                                                                )
                                                            }
                                                        />
                                                    </label>
                                                    {locales.map((lang) => (
                                                        <label key={lang}>
                                                            {tr(
                                                                "Photo caption",
                                                            )}{" "}
                                                            ·{" "}
                                                            {lang.toUpperCase()}
                                                            <input
                                                                required
                                                                maxLength={250}
                                                                value={
                                                                    captions[
                                                                        lang
                                                                    ]
                                                                }
                                                                dir={
                                                                    lang ===
                                                                    "ar"
                                                                        ? "rtl"
                                                                        : "ltr"
                                                                }
                                                                onChange={(e) =>
                                                                    setCaptions(
                                                                        {
                                                                            ...captions,
                                                                            [lang]: e
                                                                                .target
                                                                                .value,
                                                                        },
                                                                    )
                                                                }
                                                            />
                                                        </label>
                                                    ))}
                                                    <label className="check-option">
                                                        <input
                                                            type="checkbox"
                                                            checked={cover}
                                                            onChange={(e) =>
                                                                setCover(
                                                                    e.target
                                                                        .checked,
                                                                )
                                                            }
                                                        />
                                                        {tr("Use as cover")}
                                                    </label>
                                                    <button
                                                        disabled={
                                                            busy || !photo
                                                        }
                                                        className="button secondary"
                                                    >
                                                        <ImagePlus size={16} />
                                                        {tr("Upload photo")}
                                                    </button>
                                                </form>
                                            </>
                                        ) : (
                                            <p className="muted">
                                                {tr(
                                                    "Save the content before adding photos.",
                                                )}
                                            </p>
                                        )}
                                    </section>
                                )}
                            </>
                        )}
                    </section>
                </div>
            ) : (
                <section className="panel community-card">
                    <h2>{tr("Official contact details")}</h2>
                    <form
                        className="community-form"
                        onSubmit={(e) => {
                            e.preventDefault();
                            run(async () => {
                                await api("admin/site/contact", {
                                    method: "PATCH",
                                    body: {
                                        email: data.contact.email || null,
                                        phone: data.contact.phone || null,
                                        instagram:
                                            data.contact.instagram || null,
                                        facebook: data.contact.facebook || null,
                                        address: Object.fromEntries(
                                            locales.map((lang) => [
                                                lang,
                                                data.contact.address?.[lang] ||
                                                    "",
                                            ]),
                                        ),
                                    },
                                });
                                await load();
                            });
                        }}
                    >
                        {[
                            ["email", "Email", "email"],
                            ["phone", "Phone", "tel"],
                            ["instagram", "Instagram", "url"],
                            ["facebook", "Facebook", "url"],
                        ].map(([key, label, type]) => (
                            <label key={key}>
                                {tr(label)}
                                <input
                                    type={type}
                                    value={data.contact[key] || ""}
                                    onChange={(e) =>
                                        setData({
                                            ...data,
                                            contact: {
                                                ...data.contact,
                                                [key]: e.target.value,
                                            },
                                        })
                                    }
                                    dir="ltr"
                                />
                            </label>
                        ))}
                        {locales.map((lang) => (
                            <label key={lang}>
                                {tr("Address")} · {lang.toUpperCase()}
                                <input
                                    value={data.contact.address?.[lang] || ""}
                                    onChange={(e) =>
                                        setData({
                                            ...data,
                                            contact: {
                                                ...data.contact,
                                                address: {
                                                    ...data.contact.address,
                                                    [lang]: e.target.value,
                                                },
                                            },
                                        })
                                    }
                                    dir={lang === "ar" ? "rtl" : "ltr"}
                                />
                            </label>
                        ))}
                        <button disabled={busy} className="button primary">
                            {tr("Save")}
                        </button>
                    </form>
                </section>
            )}
            {pending && (
                <Modal
                    title={tr(
                        pending.type === "photo"
                            ? "Delete this photo?"
                            : "Delete this content and its photos?",
                    )}
                    close={() => setPending(null)}
                >
                    <div className="community-card community-actions">
                        <button
                            className="button secondary"
                            onClick={() => setPending(null)}
                        >
                            {tr("Cancel")}
                        </button>
                        <button
                            disabled={busy}
                            className="button destructive"
                            onClick={() =>
                                run(async () => {
                                    await api(
                                        pending.type === "photo"
                                            ? `admin/site/content/${pending.content}/photos/${pending.id}`
                                            : `admin/site/content/${pending.id}`,
                                        { method: "DELETE" },
                                    );
                                    if (pending.type === "content")
                                        setForm(null);
                                    setPending(null);
                                    await load();
                                })
                            }
                        >
                            {tr("Delete")}
                        </button>
                    </div>
                </Modal>
            )}
        </div>
    );
}

import React, { useEffect, useState } from "react";
import {
    Check,
    Image as ImageIcon,
    MessageSquare,
    Plus,
    Star,
    Trash2,
    X,
} from "lucide-react";
import { useLocale } from "./i18n";
import { siteText } from "./siteWords";

const langs = ["fr", "ar", "en"];
const languageNames = { fr: "Français", ar: "العربية", en: "English" };

/**
 * What differs between the three kinds of content this editor manages:
 * the wording of the fields, the texts that must exist before publishing,
 * how many pictures an item has and whether visitors can comment on it.
 */
const kinds = {
    program: {
        index: "03",
        title: "Programmes",
        intro: "Each programme has one picture, a title, a headline and a paragraph. The picture, title and headline appear on the Programmes page; the paragraph appears on the programme page.",
        add: "Add a programme",
        save: "Save programme",
        confirmDelete: "Delete this programme?",
        emptyTitle: "No programmes yet",
        emptyText: "Add the first programme of the club.",
        placeholderTitle: "Add or select a programme",
        publish: "Show this programme on the website",
        saved: "Programme saved.",
        savedDraft: "Programme saved as a draft.",
        missing:
            "Enter a title, a headline and a paragraph in each language before publishing.",
        summary: { label: "Headline", max: 220, rows: 2 },
        body: { label: "Paragraph", rows: 7 },
        pictures: "single",
        ordered: true,
    },
    album: {
        index: "04",
        title: "Albums",
        intro: "A photo album has a title, a short description and as many photos as you like. Albums appear on the Albums page.",
        add: "Add an album",
        save: "Save album",
        confirmDelete: "Delete this album?",
        emptyTitle: "No albums yet",
        emptyText: "Create an album and add its photos.",
        placeholderTitle: "Add or select an album",
        publish: "Show this album on the website",
        saved: "Album saved.",
        savedDraft: "Album saved as a draft.",
        missing:
            "Enter a title and a short description in each language before publishing.",
        summary: { label: "Short description", max: 700, rows: 3 },
        body: { label: "Introduction", rows: 4, optional: true },
        pictures: "many",
        ordered: true,
    },
    news: {
        index: "05",
        title: "News",
        intro: "Write articles with pictures. Visitors can comment on each article and you can answer them here. Newest articles appear first.",
        add: "Add an article",
        save: "Save article",
        confirmDelete: "Delete this article?",
        emptyTitle: "No articles yet",
        emptyText: "Write the first article of the club.",
        placeholderTitle: "Add or select an article",
        publish: "Show this article on the website",
        saved: "Article saved.",
        savedDraft: "Article saved as a draft.",
        missing:
            "Enter a title, a summary and the article in each language before publishing.",
        summary: { label: "Summary", max: 700, rows: 3 },
        body: { label: "Article", rows: 12 },
        pictures: "many",
        ordered: false,
        comments: true,
    },
};

const blank = (kind) => ({
    kind,
    position: 0,
    published: false,
    translations: Object.fromEntries(
        langs.map((lang) => [lang, { title: "", summary: "", body: "" }]),
    ),
    photos: [],
});

/**
 * Manager for programmes, photo albums and news articles.
 *
 * @param {{ kind: "program" | "album" | "news", api: Function, data: object, load: Function, Modal: Function }} props
 */
export default function ContentManager({ kind, api, data, load, Modal }) {
    const config = kinds[kind];
    const locale = useLocale(),
        tr = (key) => siteText(locale, key);
    const [form, setForm] = useState(null),
        [lang, setLang] = useState(locale),
        [files, setFiles] = useState([]),
        [busy, setBusy] = useState(false),
        [error, setError] = useState(""),
        [notice, setNotice] = useState(""),
        [remove, setRemove] = useState(false),
        [comments, setComments] = useState([]),
        [commentsVersion, setCommentsVersion] = useState(0);
    const items = data.contents.filter((c) => c.kind === kind);
    const required =
        kind === "album" ? ["title", "summary"] : ["title", "summary", "body"];
    const missingIn = (l) =>
        required.some((field) => !form?.translations[l]?.[field]?.trim());
    const thumbnail = (item) => item.cover || item.photos?.[0]?.url;
    const single = config.pictures === "single";

    /** Previews of the files chosen but not uploaded yet. */
    const [previews, setPreviews] = useState([]);
    useEffect(() => {
        const urls = files.map((file) => URL.createObjectURL(file));
        setPreviews(urls);
        return () => urls.forEach((url) => URL.revokeObjectURL(url));
    }, [files]);

    useEffect(() => {
        if (!config.comments || !form?.id) {
            setComments([]);
            return;
        }
        api(`admin/site/content/${form.id}/comments`)
            .then((result) => setComments(result.comments))
            .catch(() => setComments([]));
    }, [form?.id, commentsVersion]);

    function edit(item) {
        setCommentsVersion((version) => version + 1);
        setForm(item);
        setFiles([]);
        setError("");
        setNotice("");
        setLang(locale);
    }
    function update(field, value) {
        setForm({
            ...form,
            translations: {
                ...form.translations,
                [lang]: { ...form.translations[lang], [field]: value },
            },
        });
    }
    function setCaption(photoId, value) {
        setForm({
            ...form,
            photos: form.photos.map((photo) =>
                photo.id === photoId
                    ? {
                          ...photo,
                          captions: { ...photo.captions, [lang]: value },
                          edited: true,
                      }
                    : photo,
            ),
        });
    }

    async function save(event) {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setError("");
        setNotice("");
        try {
            if (form.published) {
                const incomplete = langs.find(missingIn);
                if (incomplete) {
                    setLang(incomplete);
                    throw Error(tr(config.missing));
                }
            }
            const result = await api(
                "admin/site/content" + (form.id ? "/" + form.id : ""),
                {
                    method: form.id ? "PATCH" : "POST",
                    body: {
                        kind,
                        ...(form.slug ? { slug: form.slug } : {}),
                        position: Number(form.position) || 0,
                        published: form.published,
                        translations: form.translations,
                    },
                },
            );
            const id = result.id;
            for (const photo of form.photos.filter((p) => p.edited)) {
                await api(`admin/site/content/${id}/photos/${photo.id}`, {
                    method: "PATCH",
                    body: { captions: photo.captions },
                });
            }
            for (const [index, file] of files.entries()) {
                const body = new FormData();
                body.append("photo", file);
                body.append("cover", index === 0 && !form.cover ? "1" : "0");
                await api(`admin/site/content/${id}/photos`, {
                    method: "POST",
                    body,
                });
            }
            const next = await load();
            setForm(next.contents.find((c) => c.id === id));
            setFiles([]);
            setNotice(tr(form.published ? config.saved : config.savedDraft));
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }

    /** Removes a photo or makes it the cover right away: no need to press Save. */
    async function photoAction(photo, action) {
        setBusy(true);
        setError("");
        try {
            if (action === "remove") {
                await api(`admin/site/content/${form.id}/photos/${photo.id}`, {
                    method: "DELETE",
                });
            } else {
                await api(`admin/site/content/${form.id}/photos/${photo.id}`, {
                    method: "PATCH",
                    body: { cover: true },
                });
            }
            const next = await load();
            setForm((current) => ({
                ...next.contents.find((c) => c.id === form.id),
                translations: current.translations,
                published: current.published,
                position: current.position,
            }));
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }

    async function changeComment(comment, body) {
        setError("");
        try {
            const result = await api(`admin/site/comments/${comment.id}`, {
                method: "PATCH",
                body,
            });
            setComments((list) =>
                list.map((c) => (c.id === comment.id ? result.comment : c)),
            );
            load();
        } catch (e) {
            setError(e.message);
        }
    }
    async function deleteComment(comment) {
        setError("");
        try {
            await api(`admin/site/comments/${comment.id}`, {
                method: "DELETE",
            });
            setComments((list) => list.filter((c) => c.id !== comment.id));
            load();
        } catch (e) {
            setError(e.message);
        }
    }

    const shownImage = single
        ? previews[0] || form?.cover || form?.photos?.[0]?.url
        : null;
    const dir = lang === "ar" ? "rtl" : "ltr";

    return (
        <section
            className="site-admin-section content-admin"
            id={"content-" + kind}
        >
            <header className="site-admin-section-head team-admin-heading">
                <span className="site-admin-index" aria-hidden="true">
                    {config.index}
                </span>
                <div>
                    <h2>{tr(config.title)}</h2>
                    <p>{tr(config.intro)}</p>
                </div>
                <button
                    className="button primary"
                    onClick={() => edit(blank(kind))}
                >
                    <Plus size={17} />
                    {tr(config.add)}
                </button>
            </header>
            {error && (
                <p className="error" role="alert">
                    {error}
                </p>
            )}
            {notice && (
                <p role="status" className="site-manager-notice">
                    <Check size={16} aria-hidden="true" />
                    {notice}
                </p>
            )}
            <div className="site-editor-grid">
                <section className="site-admin-card site-content-list">
                    {!items.length && (
                        <div className="team-admin-empty">
                            <ImageIcon size={28} />
                            <h3>{tr(config.emptyTitle)}</h3>
                            <p>{tr(config.emptyText)}</p>
                        </div>
                    )}
                    {items.map((item) => (
                        <button
                            className={
                                "site-content-item " +
                                (form?.id === item.id ? "selected" : "")
                            }
                            key={item.id}
                            onClick={() => edit(item)}
                        >
                            <span
                                className="team-list-thumb"
                                aria-hidden="true"
                            >
                                {thumbnail(item) ? (
                                    <img src={thumbnail(item)} alt="" />
                                ) : (
                                    <ImageIcon size={20} />
                                )}
                            </span>
                            <span className="team-list-text">
                                <strong>
                                    {item.translations[locale]?.title ||
                                        item.translations.fr?.title ||
                                        tr(config.title)}
                                </strong>
                                <small>
                                    {config.comments && item.comments_total > 0
                                        ? `${item.comments_total} ${tr("Comments")}` +
                                          (item.comments_unanswered
                                              ? ` · ${item.comments_unanswered} ${tr("awaiting a reply")}`
                                              : "")
                                        : item.translations[locale]?.summary}
                                </small>
                            </span>
                            <span
                                className={
                                    "site-admin-pill " +
                                    (item.published ? "is-live" : "is-draft")
                                }
                            >
                                {tr(item.published ? "Published" : "Draft")}
                            </span>
                        </button>
                    ))}
                </section>
                {form ? (
                    <form
                        onSubmit={save}
                        className="site-admin-card community-form content-form"
                    >
                        <div
                            className="site-admin-languages"
                            role="group"
                            aria-label={tr("Language")}
                        >
                            {langs.map((l) => (
                                <button
                                    type="button"
                                    aria-pressed={lang === l}
                                    key={l}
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
                        <div className="team-form-fields">
                            <label className="team-form-wide">
                                {tr("Title")}
                                <input
                                    maxLength={180}
                                    value={form.translations[lang]?.title || ""}
                                    dir={dir}
                                    onChange={(e) =>
                                        update("title", e.target.value)
                                    }
                                />
                            </label>
                            <label className="team-form-wide">
                                {tr(config.summary.label)}
                                <textarea
                                    rows={config.summary.rows}
                                    maxLength={config.summary.max}
                                    value={
                                        form.translations[lang]?.summary || ""
                                    }
                                    dir={dir}
                                    onChange={(e) =>
                                        update("summary", e.target.value)
                                    }
                                />
                                <small>
                                    {
                                        (form.translations[lang]?.summary || "")
                                            .length
                                    }{" "}
                                    / {config.summary.max}
                                </small>
                            </label>
                            <label className="team-form-wide">
                                {tr(config.body.label)}
                                <textarea
                                    rows={config.body.rows}
                                    maxLength={30000}
                                    value={form.translations[lang]?.body || ""}
                                    dir={dir}
                                    onChange={(e) =>
                                        update("body", e.target.value)
                                    }
                                />
                            </label>
                        </div>
                        <fieldset className="content-photos">
                            <legend>{tr(single ? "Picture" : "Photos")}</legend>
                            {single && shownImage && (
                                <div className="content-picture">
                                    <img src={shownImage} alt="" />
                                </div>
                            )}
                            {!single && (
                                <ul className="content-photo-grid">
                                    {form.photos.map((photo) => (
                                        <li key={photo.id}>
                                            <img src={photo.url} alt="" />
                                            <input
                                                aria-label={tr("Caption")}
                                                placeholder={tr("Caption")}
                                                maxLength={250}
                                                dir={dir}
                                                value={
                                                    photo.captions?.[lang] || ""
                                                }
                                                onChange={(e) =>
                                                    setCaption(
                                                        photo.id,
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                            <div className="content-photo-tools">
                                                <button
                                                    type="button"
                                                    className={
                                                        form.cover === photo.url
                                                            ? "is-cover"
                                                            : ""
                                                    }
                                                    disabled={
                                                        busy ||
                                                        form.cover === photo.url
                                                    }
                                                    onClick={() =>
                                                        photoAction(
                                                            photo,
                                                            "cover",
                                                        )
                                                    }
                                                >
                                                    <Star
                                                        size={14}
                                                        aria-hidden="true"
                                                    />
                                                    {tr(
                                                        form.cover === photo.url
                                                            ? "Cover"
                                                            : "Make cover",
                                                    )}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="is-danger"
                                                    disabled={busy}
                                                    aria-label={tr(
                                                        "Remove this photo",
                                                    )}
                                                    onClick={() =>
                                                        photoAction(
                                                            photo,
                                                            "remove",
                                                        )
                                                    }
                                                >
                                                    <Trash2
                                                        size={14}
                                                        aria-hidden="true"
                                                    />
                                                </button>
                                            </div>
                                        </li>
                                    ))}
                                    {previews.map((url, index) => (
                                        <li key={url} className="is-new">
                                            <img src={url} alt="" />
                                            <span>{tr("Not saved yet")}</span>
                                            <button
                                                type="button"
                                                className="is-danger"
                                                aria-label={tr(
                                                    "Remove this photo",
                                                )}
                                                onClick={() =>
                                                    setFiles(
                                                        files.filter(
                                                            (_, i) =>
                                                                i !== index,
                                                        ),
                                                    )
                                                }
                                            >
                                                <X size={14} />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <label className="content-file">
                                {tr(
                                    single
                                        ? form.cover || form.photos.length
                                            ? "Replace the picture"
                                            : "Choose the picture"
                                        : "Add photos",
                                )}
                                <input
                                    key={(form.id || "new") + files.length}
                                    type="file"
                                    multiple={!single}
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={(e) => {
                                        const chosen = [...e.target.files];
                                        setFiles(
                                            single
                                                ? chosen.slice(0, 1)
                                                : [...files, ...chosen],
                                        );
                                    }}
                                />
                                <small>
                                    {tr(
                                        "JPG, PNG or WebP, up to 8 MB each. Photos are uploaded when you save.",
                                    )}
                                </small>
                            </label>
                        </fieldset>
                        <div className="team-form-fields">
                            {config.ordered && (
                                <label>
                                    {tr("Display order")}
                                    <input
                                        type="number"
                                        min={0}
                                        max={10000}
                                        value={form.position}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                position: e.target.value,
                                            })
                                        }
                                    />
                                </label>
                            )}
                            <label className="site-admin-switch">
                                <input
                                    type="checkbox"
                                    checked={form.published}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            published: e.target.checked,
                                        })
                                    }
                                />
                                <span aria-hidden="true" />
                                {tr(config.publish)}
                            </label>
                        </div>
                        <div className="team-form-actions">
                            {form.id && (
                                <button
                                    type="button"
                                    disabled={busy}
                                    className="button destructive"
                                    onClick={() => setRemove(true)}
                                >
                                    <Trash2 size={16} />
                                    {tr("Delete")}
                                </button>
                            )}
                            <button disabled={busy} className="button primary">
                                {tr(config.save)}
                            </button>
                        </div>
                    </form>
                ) : (
                    <div className="site-admin-card team-admin-placeholder">
                        <ImageIcon size={30} aria-hidden="true" />
                        <h3>{tr(config.placeholderTitle)}</h3>
                    </div>
                )}
            </div>
            {config.comments && form?.id && (
                <section className="site-admin-card content-comments">
                    <h3>
                        <MessageSquare size={18} aria-hidden="true" />
                        {tr("Comments")} ({comments.length})
                    </h3>
                    {!comments.length && (
                        <p className="muted">{tr("No comments yet")}</p>
                    )}
                    <ul>
                        {comments.map((comment) => (
                            <CommentRow
                                key={comment.id}
                                comment={comment}
                                tr={tr}
                                locale={locale}
                                onChange={(body) =>
                                    changeComment(comment, body)
                                }
                                onDelete={() => deleteComment(comment)}
                            />
                        ))}
                    </ul>
                </section>
            )}
            {remove && (
                <Modal
                    title={tr(config.confirmDelete)}
                    close={() => setRemove(false)}
                >
                    <div className="community-card community-actions">
                        <button
                            className="button secondary"
                            onClick={() => setRemove(false)}
                        >
                            {tr("Cancel")}
                        </button>
                        <button
                            className="button destructive"
                            disabled={busy}
                            onClick={async () => {
                                setBusy(true);
                                try {
                                    await api("admin/site/content/" + form.id, {
                                        method: "DELETE",
                                    });
                                    await load();
                                    setForm(null);
                                    setRemove(false);
                                } catch (e) {
                                    setError(e.message);
                                    setRemove(false);
                                } finally {
                                    setBusy(false);
                                }
                            }}
                        >
                            {tr("Delete")}
                        </button>
                    </div>
                </Modal>
            )}
        </section>
    );
}

/** One visitor comment with the administrator's public reply. */
function CommentRow({ comment, tr, locale, onChange, onDelete }) {
    const [reply, setReply] = useState(comment.reply || "");
    useEffect(() => setReply(comment.reply || ""), [comment.reply]);
    const date = new Date(comment.created_at).toLocaleString(
        { fr: "fr-FR", ar: "ar-MA", en: "en-GB" }[locale],
        { dateStyle: "medium", timeStyle: "short" },
    );
    return (
        <li
            className={
                "content-comment" + (comment.visible ? "" : " is-hidden")
            }
        >
            <div className="content-comment-head">
                <strong>{comment.name}</strong>
                <small>{date}</small>
                {!comment.visible && (
                    <span className="site-admin-pill is-draft">
                        {tr("Hidden")}
                    </span>
                )}
                {comment.visible && !comment.reply && (
                    <span className="site-admin-pill is-live">
                        {tr("awaiting a reply")}
                    </span>
                )}
            </div>
            <p dir="auto">{comment.message}</p>
            <label>
                {tr("Your public reply")}
                <textarea
                    rows={2}
                    maxLength={1500}
                    dir="auto"
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                />
            </label>
            <div className="content-comment-actions">
                <button
                    type="button"
                    className="button primary"
                    disabled={reply.trim() === (comment.reply || "")}
                    onClick={() => onChange({ reply })}
                >
                    {tr("Save reply")}
                </button>
                <button
                    type="button"
                    className="button secondary"
                    onClick={() => onChange({ visible: !comment.visible })}
                >
                    {tr(comment.visible ? "Hide" : "Show")}
                </button>
                <button
                    type="button"
                    className="button destructive"
                    onClick={onDelete}
                >
                    <Trash2 size={15} aria-hidden="true" />
                    {tr("Delete")}
                </button>
            </div>
        </li>
    );
}

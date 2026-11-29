import React, { useEffect, useState } from "react";
import { Plus, Users, Trash2 } from "lucide-react";
import { useLocale } from "./i18n";
import { siteText } from "./siteWords";
const langs = ["fr", "ar", "en"];
const empty = () => ({
    kind: "team",
    slug: "member-" + crypto.randomUUID(),
    position: 0,
    published: false,
    translations: Object.fromEntries(
        langs.map((lang) => [lang, { title: "", summary: "", body: "" }]),
    ),
});
export default function TeamManager({ api, data, load, Modal }) {
    const locale = useLocale(),
        tr = (key) => siteText(locale, key);
    const [form, setForm] = useState(null),
        [lang, setLang] = useState(locale),
        [file, setFile] = useState(null),
        [preview, setPreview] = useState(null),
        [busy, setBusy] = useState(false),
        [error, setError] = useState(""),
        [notice, setNotice] = useState(""),
        [remove, setRemove] = useState(false);
    useEffect(() => {
        if (!file) {
            setPreview(null);
            return;
        }
        const url = URL.createObjectURL(file);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);
    const members = data.contents.filter((c) => c.kind === "team");
    const image = preview || form?.cover || form?.photos?.[0]?.url;
    function edit(member) {
        setForm(member);
        setFile(null);
        setError("");
        setNotice("");
        setLang(locale);
    }
    function update(key, value) {
        setForm({
            ...form,
            translations: {
                ...form.translations,
                [lang]: { ...form.translations[lang], [key]: value },
            },
        });
    }
    async function save(e) {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setError("");
        setNotice("");
        let id = form.id;
        try {
            if (form.published) {
                const missing = langs.find(
                    (l) =>
                        !form.translations[l]?.title?.trim() ||
                        !form.translations[l]?.summary?.trim(),
                );
                if (missing) {
                    setLang(missing);
                    throw Error(
                        tr(
                            "Enter a name and role in each language before publishing.",
                        ),
                    );
                }
            }
            const payload = {
                kind: "team",
                slug: form.slug,
                position: Number(form.position),
                published: form.published,
                translations: form.translations,
            };
            const result = await api(
                "admin/site/content" + (id ? "/" + id : ""),
                { method: id ? "PATCH" : "POST", body: payload },
            );
            id = result.id;
            setForm((current) => ({ ...current, id }));
            if (file) {
                const body = new FormData();
                body.append("photo", file);
                body.append("cover", "1");
                langs.forEach((l) =>
                    body.append(
                        `captions[${l}]`,
                        form.translations[l]?.title ||
                            form.translations[lang]?.title ||
                            "Team",
                    ),
                );
                await api(`admin/site/content/${id}/photos`, {
                    method: "POST",
                    body,
                });
            }
            const next = await load();
            setForm(next.contents.find((c) => c.id === id));
            setFile(null);
            setNotice(
                tr(
                    form.published
                        ? "Member published."
                        : "Member saved as a draft.",
                ),
            );
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <section className="team-admin">
            <div className="team-admin-heading">
                <div>
                    <h2>{tr("Team members")}</h2>
                    <p className="muted">
                        {tr(
                            "One profile per person: a photo, name, role and description. Published profiles appear in the carousel.",
                        )}
                    </p>
                </div>
                <button
                    className="button primary"
                    onClick={() => edit(empty())}
                >
                    <Plus size={17} />
                    {tr("Add team member")}
                </button>
            </div>
            {error && (
                <p className="error" role="alert">
                    {error}
                </p>
            )}
            {notice && (
                <p role="status" className="site-manager-notice">
                    {notice}
                </p>
            )}
            <div className="site-editor-grid">
                <section className="panel community-card site-content-list">
                    {!members.length && (
                        <div className="team-admin-empty">
                            <Users size={32} />
                            <h3>{tr("No team members yet")}</h3>
                            <p>
                                {tr(
                                    "The Our team section is an introduction. Add each person here to create their card.",
                                )}
                            </p>
                        </div>
                    )}
                    {members.map((member) => (
                        <button
                            className={
                                "site-content-item " +
                                (form?.id === member.id ? "selected" : "")
                            }
                            key={member.id}
                            onClick={() => edit(member)}
                        >
                            <span>
                                <strong>
                                    {member.translations[locale]?.title ||
                                        member.translations.fr?.title ||
                                        tr("Team member")}
                                </strong>
                                <small>
                                    {member.translations[locale]?.summary}
                                </small>
                                <small>
                                    {tr(
                                        member.published
                                            ? "Published"
                                            : "Draft",
                                    )}
                                </small>
                            </span>
                        </button>
                    ))}
                </section>
                {form ? (
                    <form
                        onSubmit={save}
                        className="panel community-card community-form team-profile-form"
                    >
                        <div className="team-admin-photo">
                            <div>
                                {image ? (
                                    <img src={image} alt={tr("Member photo")} />
                                ) : (
                                    <Users size={44} />
                                )}
                            </div>
                            <label>
                                {tr("Member photo")}
                                <input
                                    key={form.id || form.slug}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={(e) =>
                                        setFile(e.target.files[0] || null)
                                    }
                                />
                                <small>
                                    {tr(
                                        "Choose one portrait for this person. JPG, PNG or WebP, up to 8 MB.",
                                    )}
                                </small>
                            </label>
                        </div>
                        <div className="community-actions">
                            {langs.map((l) => (
                                <button
                                    type="button"
                                    className={
                                        "button " +
                                        (lang === l ? "primary" : "secondary")
                                    }
                                    aria-pressed={lang === l}
                                    key={l}
                                    onClick={() => setLang(l)}
                                >
                                    {
                                        {
                                            fr: "Français",
                                            ar: "العربية",
                                            en: "English",
                                        }[l]
                                    }
                                </button>
                            ))}
                        </div>
                        <label>
                            {tr("Name")}
                            <input
                                maxLength={180}
                                value={form.translations[lang]?.title || ""}
                                dir={lang === "ar" ? "rtl" : "ltr"}
                                onChange={(e) =>
                                    update("title", e.target.value)
                                }
                            />
                        </label>
                        <label>
                            {tr("Role")}
                            <input
                                maxLength={700}
                                value={form.translations[lang]?.summary || ""}
                                dir={lang === "ar" ? "rtl" : "ltr"}
                                onChange={(e) =>
                                    update("summary", e.target.value)
                                }
                            />
                        </label>
                        <label>
                            {tr("Short description")}
                            <textarea
                                rows={4}
                                maxLength={30000}
                                value={form.translations[lang]?.body || ""}
                                dir={lang === "ar" ? "rtl" : "ltr"}
                                onChange={(e) => update("body", e.target.value)}
                            />
                        </label>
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
                        <label className="check-option">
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
                            {tr("Show this member on the website")}
                        </label>
                        <div className="community-actions">
                            <button disabled={busy} className="button primary">
                                {tr("Save member")}
                            </button>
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
                        </div>
                        <aside className="team-profile-preview">
                            <small>{tr("Card preview")}</small>
                            {image && <img src={image} alt="" />}
                            <h3>
                                {form.translations[lang]?.title || tr("Name")}
                            </h3>
                            <strong>
                                {form.translations[lang]?.summary || tr("Role")}
                            </strong>
                            <p>
                                {form.translations[lang]?.body ||
                                    tr("Short description")}
                            </p>
                        </aside>
                    </form>
                ) : (
                    <div className="panel community-card">
                        <h3>{tr("Add or select a team member")}</h3>
                        <p className="muted">
                            {tr(
                                "Edit each person separately. Save their details and photo together.",
                            )}
                        </p>
                    </div>
                )}
            </div>
            {remove && (
                <Modal
                    title={tr("Delete this team member?")}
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

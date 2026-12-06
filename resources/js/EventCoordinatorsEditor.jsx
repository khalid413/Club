import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Plus, Trash2, UserRound } from "lucide-react";
import { t } from "./i18n";

const languages = ["fr", "ar", "en"];
const emptyTexts = () =>
    Object.fromEntries(
        languages.map((code) => [code, { role: "", description: "" }]),
    );

export const blankCoordinator = () => ({
    key: crypto.randomUUID(),
    id: null,
    name: "",
    photo: "",
    file: null,
    removePhoto: false,
    email: "",
    phone: "",
    translations: emptyTexts(),
});

/** The editable list for an event being edited, from the coordinators the server sent. */
export const coordinatorsFrom = (event) =>
    (event?.coordinators || []).map((coordinator) => ({
        ...blankCoordinator(),
        key: "coordinator-" + coordinator.id,
        id: coordinator.id,
        name: coordinator.name,
        photo: coordinator.photo ? "/storage/" + coordinator.photo : "",
        email: coordinator.email || "",
        phone: coordinator.phone || "",
        translations: Object.fromEntries(
            languages.map((code) => [
                code,
                {
                    role: coordinator.translations?.[code]?.role || "",
                    description:
                        coordinator.translations?.[code]?.description || "",
                },
            ]),
        ),
    }));

/** Adds the coordinators to the event form data, in the shape the server expects. */
export function appendCoordinators(data, list) {
    data.set("sync_coordinators", "1");
    list.forEach((item, index) => {
        const field = (name) => `coordinators[${index}][${name}]`;
        if (item.id) data.set(field("id"), item.id);
        data.set(field("name"), item.name.trim());
        data.set(field("email"), item.email.trim());
        data.set(field("phone"), item.phone.trim());
        languages.forEach((code) => {
            data.set(
                `coordinators[${index}][translations][${code}][role]`,
                item.translations[code].role,
            );
            data.set(
                `coordinators[${index}][translations][${code}][description]`,
                item.translations[code].description,
            );
        });
        if (item.file) data.set(field("photo"), item.file);
        else if (item.removePhoto) data.set(field("remove_photo"), "1");
    });
}

function Portrait({ item }) {
    const [preview, setPreview] = useState("");
    useEffect(() => {
        if (!item.file) {
            setPreview("");
            return;
        }
        const url = URL.createObjectURL(item.file);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [item.file]);
    const source = preview || (item.removePhoto ? "" : item.photo);
    return (
        <div className="coordinator-photo">
            {source ? (
                <img src={source} alt="" />
            ) : (
                <UserRound size={34} aria-hidden="true" />
            )}
        </div>
    );
}

/**
 * Step two of the event form: the people who coordinate the event. The role and the description
 * are written in the language chosen with the language buttons of the form.
 */
export default function EventCoordinatorsEditor({ list, setList, tab }) {
    const change = (key, patch) =>
        setList(
            list.map((item) =>
                item.key === key ? { ...item, ...patch } : item,
            ),
        );
    const changeText = (item, field, value) =>
        change(item.key, {
            translations: {
                ...item.translations,
                [tab]: { ...item.translations[tab], [field]: value },
            },
        });
    const move = (index, step) => {
        const next = [...list];
        [next[index], next[index + step]] = [next[index + step], next[index]];
        setList(next);
    };
    const dir = tab === "ar" ? "rtl" : "ltr";
    return (
        <div className="coordinators-editor">
            <p className="form-help">
                {t(
                    "Coordinators appear with their photo on the public event page. Visitors tap a photo to see the details.",
                )}
            </p>
            {list.length > 0 && (
                <ol className="coordinator-list">
                    {list.map((item, index) => (
                        <li className="coordinator-card" key={item.key}>
                            <Portrait item={item} />
                            <div className="coordinator-fields">
                                <label>
                                    {t("Full name")}
                                    <input
                                        value={item.name}
                                        maxLength={120}
                                        onChange={(e) =>
                                            change(item.key, {
                                                name: e.target.value,
                                            })
                                        }
                                    />
                                </label>
                                <label>
                                    {t("Role")}
                                    <span className="muted">
                                        {t("(optional)")}
                                    </span>
                                    <input
                                        value={item.translations[tab].role}
                                        dir={dir}
                                        maxLength={120}
                                        onChange={(e) =>
                                            changeText(
                                                item,
                                                "role",
                                                e.target.value,
                                            )
                                        }
                                    />
                                </label>
                                <label className="coordinator-wide">
                                    {t("Description")}
                                    <span className="muted">
                                        {t("(optional)")}
                                    </span>
                                    <textarea
                                        value={
                                            item.translations[tab].description
                                        }
                                        dir={dir}
                                        rows={3}
                                        maxLength={2000}
                                        onChange={(e) =>
                                            changeText(
                                                item,
                                                "description",
                                                e.target.value,
                                            )
                                        }
                                    />
                                </label>
                                <label>
                                    {t("Email")}
                                    <span className="muted">
                                        {t("(optional)")}
                                    </span>
                                    <input
                                        type="email"
                                        dir="ltr"
                                        value={item.email}
                                        maxLength={150}
                                        onChange={(e) =>
                                            change(item.key, {
                                                email: e.target.value,
                                            })
                                        }
                                    />
                                </label>
                                <label>
                                    {t("Phone number")}
                                    <span className="muted">
                                        {t("(optional)")}
                                    </span>
                                    <input
                                        type="tel"
                                        dir="ltr"
                                        value={item.phone}
                                        maxLength={30}
                                        placeholder="+212 6 12 34 56 78"
                                        onChange={(e) =>
                                            change(item.key, {
                                                phone: e.target.value,
                                            })
                                        }
                                    />
                                </label>
                                <label className="coordinator-wide">
                                    {t("Photo")}
                                    <span className="muted">
                                        {t("(optional)")}
                                    </span>
                                    <input
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp"
                                        onChange={(e) =>
                                            change(item.key, {
                                                file:
                                                    e.target.files?.[0] || null,
                                                removePhoto: false,
                                            })
                                        }
                                    />
                                    <small>
                                        {t("JPG, PNG or WebP · max 5 MB")}
                                    </small>
                                </label>
                                {(item.photo || item.file) &&
                                    !item.removePhoto && (
                                        <button
                                            type="button"
                                            className="button secondary coordinator-remove-photo"
                                            onClick={() =>
                                                change(item.key, {
                                                    file: null,
                                                    removePhoto: true,
                                                })
                                            }
                                        >
                                            {t("Remove this photo")}
                                        </button>
                                    )}
                            </div>
                            <div className="coordinator-actions">
                                <button
                                    type="button"
                                    className="icon-button"
                                    aria-label={t("Move up")}
                                    disabled={index === 0}
                                    onClick={() => move(index, -1)}
                                >
                                    <ChevronUp size={16} />
                                </button>
                                <button
                                    type="button"
                                    className="icon-button"
                                    aria-label={t("Move down")}
                                    disabled={index === list.length - 1}
                                    onClick={() => move(index, 1)}
                                >
                                    <ChevronDown size={16} />
                                </button>
                                <button
                                    type="button"
                                    className="icon-button danger"
                                    aria-label={t("Remove this coordinator")}
                                    onClick={() =>
                                        setList(
                                            list.filter(
                                                (other) =>
                                                    other.key !== item.key,
                                            ),
                                        )
                                    }
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        </li>
                    ))}
                </ol>
            )}
            {list.length < 12 ? (
                <button
                    type="button"
                    className="button secondary"
                    onClick={() => setList([...list, blankCoordinator()])}
                >
                    <Plus size={16} />
                    {t("Add a coordinator")}
                </button>
            ) : (
                <p className="form-help">
                    {t("You can add up to 12 coordinators.")}
                </p>
            )}
        </div>
    );
}

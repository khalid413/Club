import React, { useEffect, useState } from "react";
import { Camera, Check, Plus } from "lucide-react";
import { t } from "./i18n";

export default function PhotoUpload({ name }) {
    const [preview, setPreview] = useState(null);
    const [error, setError] = useState(false);
    useEffect(
        () => () => {
            if (preview) URL.revokeObjectURL(preview);
        },
        [preview],
    );
    function selectPhoto(event) {
        const input = event.target;
        const file = input.files?.[0];
        if (!file) return;
        if (
            !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
            file.size > 4 * 1024 * 1024
        ) {
            input.value = "";
            setPreview(null);
            setError(true);
            return;
        }
        setError(false);
        setPreview(URL.createObjectURL(file));
    }
    const typed = name.trim();
    return (
        <div className="photo-upload">
            <div className="photo-decoration" aria-hidden="true">
                <span />
                <span />
                <span />
            </div>
            <label className="photo-picker">
                <input
                    name="photo"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    required
                    onChange={selectPhoto}
                    aria-label={t("Profile photo")}
                />
                <span
                    className={"photo-circle " + (preview ? "has-photo" : "")}
                >
                    {preview ? (
                        <img src={preview} alt={t("Your photo preview")} />
                    ) : (
                        <>
                            <span className="photo-initials">
                                {(typed || "Khalid")
                                    .split(/\s+/)
                                    .slice(0, 2)
                                    .map((part) => part[0])
                                    .join("")}
                            </span>
                            <Camera className="photo-camera" size={21} />
                        </>
                    )}
                </span>
                <span className="photo-add" aria-hidden="true">
                    {preview ? <Check size={15} /> : <Plus size={17} />}
                </span>
            </label>
            <strong
                className={"photo-live-name" + (typed ? " is-filled" : "")}
                dir="auto"
                aria-live="polite"
            >
                {typed
                    ? Array.from(typed).map((character, index) => (
                          <span className="name-char" key={index}>
                              {character === " " ? " " : character}
                          </span>
                      ))
                    : "Khalid"}
            </strong>
            <span className="photo-hint">
                {t(preview ? "Change photo" : "Add your photo")} <span>·</span>{" "}
                {t("A face to remember.")}
            </span>
            <small>{t("JPG, PNG or WebP, up to 4 MB.")}</small>
            {error && (
                <p className="error" role="alert">
                    {t("Choose a JPG, PNG or WebP image under 4 MB.")}
                </p>
            )}
        </div>
    );
}

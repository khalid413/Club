import React, { useEffect, useRef, useState } from "react";
import { Camera, KeyRound, ShieldCheck } from "lucide-react";
import "../css/account.css";
import { t } from "./i18n";
import Avatar from "./Avatar";
import PasswordInput from "./PasswordInput";

const maxPhotoSize = 4 * 1024 * 1024;

/**
 * "My profile": photo, name and contact details, and the password.
 * Changing the password needs the current one, and the member is notified when it changes.
 * `focusPassword` changes each time the key button in the header is pressed.
 */
export default function Account({
    api,
    session,
    onUser,
    notify,
    reloadNotifications,
    focusPassword,
}) {
    const user = session.user;
    const [preview, setPreview] = useState(null);
    const [photoError, setPhotoError] = useState("");
    const [profileError, setProfileError] = useState("");
    const [passwordError, setPasswordError] = useState("");
    const [saving, setSaving] = useState(false);
    const [changing, setChanging] = useState(false);
    const passwordPanel = useRef(null);
    const profileForm = useRef(null);

    useEffect(
        () => () => {
            if (preview) URL.revokeObjectURL(preview);
        },
        [preview],
    );

    useEffect(() => {
        if (!focusPassword) return;
        passwordPanel.current?.scrollIntoView({
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                ? "auto"
                : "smooth",
            block: "center",
        });
        passwordPanel.current?.querySelector("input")?.focus({
            preventScroll: true,
        });
    }, [focusPassword]);

    function choosePhoto(event) {
        const input = event.target;
        const file = input.files?.[0];
        if (!file) return;
        if (
            !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
            file.size > maxPhotoSize
        ) {
            input.value = "";
            setPreview(null);
            setPhotoError(t("Choose a JPG, PNG or WebP image under 4 MB."));
            return;
        }
        setPhotoError("");
        setPreview(URL.createObjectURL(file));
    }

    async function saveProfile(event) {
        event.preventDefault();
        if (saving) return;
        setSaving(true);
        setProfileError("");
        try {
            const body = new FormData(event.currentTarget);
            body.set(
                "phone",
                String(body.get("phone")).replace(/[\s.\-()]/g, ""),
            );
            if (!body.get("photo")?.size) body.delete("photo");
            const saved = await api("profile", { method: "POST", body });
            onUser(saved);
            setPreview(null);
            profileForm.current.elements.photo.value = "";
            notify(t("Your profile was updated."));
        } catch (problem) {
            setProfileError(problem.message);
        } finally {
            setSaving(false);
        }
    }

    async function changePassword(event) {
        event.preventDefault();
        if (changing) return;
        const form = event.currentTarget;
        const values = new FormData(form);
        if (values.get("password") !== values.get("password_confirmation")) {
            setPasswordError(t("The two new passwords do not match."));
            return;
        }
        setChanging(true);
        setPasswordError("");
        try {
            const saved = await api("profile/password", {
                method: "PUT",
                body: Object.fromEntries(values),
            });
            onUser(saved);
            form.reset();
            notify(t("Your password was changed."));
            reloadNotifications?.();
        } catch (problem) {
            setPasswordError(problem.message);
        } finally {
            setChanging(false);
        }
    }

    return (
        <div className="account-grid">
            <section className="panel account-panel">
                <div className="panel-title">
                    <h3>{t("My profile")}</h3>
                </div>
                <form
                    ref={profileForm}
                    onSubmit={saveProfile}
                    className="account-form"
                >
                    <label className="account-photo">
                        <input
                            name="photo"
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={choosePhoto}
                            aria-label={t("Change photo")}
                        />
                        {preview ? (
                            <img
                                className="avatar large"
                                src={preview}
                                alt={t("Your photo preview")}
                            />
                        ) : (
                            <Avatar user={user} large />
                        )}
                        <span className="account-photo-badge">
                            <Camera size={16} aria-hidden="true" />
                        </span>
                        <span className="account-photo-text">
                            <strong>{t("Change photo")}</strong>
                            <small>{t("JPG, PNG or WebP, up to 4 MB.")}</small>
                        </span>
                    </label>
                    {photoError && (
                        <p className="error" role="alert">
                            {photoError}
                        </p>
                    )}
                    <label>
                        {t("Full name")}
                        <input
                            name="name"
                            defaultValue={user.name}
                            required
                            maxLength={120}
                            autoComplete="name"
                        />
                    </label>
                    <label>
                        {t("Email address")}
                        <input
                            name="email"
                            type="email"
                            defaultValue={user.email}
                            required
                            autoComplete="email"
                        />
                    </label>
                    <label>
                        {t("Phone number")}
                        <input
                            name="phone"
                            type="tel"
                            dir="ltr"
                            defaultValue={user.phone}
                            required
                            pattern="\+?[0-9 ]{8,18}"
                            autoComplete="tel"
                        />
                    </label>
                    {profileError && (
                        <div className="error" role="alert">
                            {profileError}
                        </div>
                    )}
                    <button className="button primary" disabled={saving}>
                        {saving ? t("Just a moment…") : t("Save changes")}
                    </button>
                </form>
            </section>
            <section
                className={
                    "panel account-panel" +
                    (user.password_changed_at ? "" : " needs-attention")
                }
                ref={passwordPanel}
            >
                <div className="panel-title">
                    <h3>{t("Password")}</h3>
                    {user.password_changed_at ? (
                        <span className="badge green">
                            <ShieldCheck size={13} aria-hidden="true" />
                            {t("Personal password")}
                        </span>
                    ) : (
                        <span className="badge amber">
                            <KeyRound size={13} aria-hidden="true" />
                            {t("To change")}
                        </span>
                    )}
                </div>
                <form onSubmit={changePassword} className="account-form">
                    {!user.password_changed_at && (
                        <p className="account-hint">
                            {t(
                                "You are still using the password given by the club. Choose your own to keep your account safe.",
                            )}
                        </p>
                    )}
                    <PasswordInput
                        label={t("Current password")}
                        name="current_password"
                        autoComplete="current-password"
                        required
                    />
                    <PasswordInput
                        label={t("New password")}
                        name="password"
                        autoComplete="new-password"
                        minLength={8}
                        required
                    />
                    <PasswordInput
                        label={t("Confirm the new password")}
                        name="password_confirmation"
                        autoComplete="new-password"
                        minLength={8}
                        required
                    />
                    <small className="muted">
                        {t("At least 8 characters.")}
                    </small>
                    {passwordError && (
                        <div className="error" role="alert">
                            {passwordError}
                        </div>
                    )}
                    <button className="button primary" disabled={changing}>
                        {changing
                            ? t("Just a moment…")
                            : t("Change my password")}
                    </button>
                </form>
            </section>
        </div>
    );
}

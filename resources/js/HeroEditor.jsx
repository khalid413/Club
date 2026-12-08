import React, { useEffect, useRef, useState } from "react";
import { Film, Trash2, Upload } from "lucide-react";
import { useLocale } from "./i18n";
import { siteText } from "./siteWords";

const accepted = "video/mp4,video/webm,image/jpeg,image/png,image/webp";
const videoLimit = 25 * 1024 * 1024;
const photoLimit = 8 * 1024 * 1024;

/**
 * Chooses the background of the home page hero: a short video or a photo.
 * Without one the hero shows the club's slideshow photo.
 */
export default function HeroEditor({ api, hero, onSaved, mobile = false }) {
    const locale = useLocale(),
        tr = (key) => siteText(locale, key);
    const [busy, setBusy] = useState(false),
        [error, setError] = useState(""),
        [done, setDone] = useState(""),
        [preview, setPreview] = useState(null),
        [progress, setProgress] = useState(0);
    const input = useRef(null);
    const endpoint = mobile ? "admin/site/hero/mobile" : "admin/site/hero";
    useEffect(
        () => () => {
            if (preview) URL.revokeObjectURL(preview.url);
        },
        [preview],
    );
    const shown = preview || hero;

    async function choose(event) {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        setError("");
        setDone("");
        const video = file.type.startsWith("video/");
        if (!accepted.split(",").includes(file.type)) {
            setError(
                tr("Choose an MP4 or WebM video, or a JPG, PNG or WebP photo."),
            );
            return;
        }
        if (file.size > (video ? videoLimit : photoLimit)) {
            setError(
                tr(
                    video
                        ? "The video must be 25 MB or smaller."
                        : "The photo must be 8 MB or smaller.",
                ),
            );
            return;
        }
        setPreview({
            type: video ? "video" : "image",
            url: URL.createObjectURL(file),
        });
        setBusy(true);
        setProgress(0);
        try {
            const body = new FormData();
            body.append("media", file);
            const saved = await api(endpoint, {
                method: "POST",
                body,
                onProgress: (fraction) => setProgress(fraction),
            });
            onSaved(saved);
            setDone(tr("Hero saved. It is live on the home page."));
        } catch (e) {
            setError(e.message);
        } finally {
            setPreview(null);
            setBusy(false);
        }
    }

    async function remove() {
        if (!window.confirm(tr("Remove the hero background?"))) return;
        setBusy(true);
        setError("");
        setDone("");
        try {
            await api(endpoint, { method: "DELETE" });
            onSaved(null);
            setDone(tr("Hero background removed."));
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="site-admin-card hero-editor">
            <h2>{tr(mobile ? "Home hero on phones" : "Home hero")}</h2>
            <p className="hero-editor-note">
                {tr(
                    mobile
                        ? "Shown instead of the main hero on phones. Use a tall photo or video, so the picture fits a portrait screen. Without one, phones show the main hero."
                        : "The background of the first screen of the home page. A short silent video loops behind the title; on phones with data saving it falls back to a still picture.",
                )}
            </p>
            <div className="hero-editor-preview">
                {shown?.type === "video" ? (
                    <video
                        key={shown.url}
                        src={shown.url}
                        muted
                        loop
                        playsInline
                        autoPlay
                        aria-label={tr("Hero background preview")}
                    />
                ) : shown?.type === "image" ? (
                    <img src={shown.url} alt={tr("Hero background preview")} />
                ) : (
                    <p>
                        <Film size={28} aria-hidden="true" />
                        {tr(
                            mobile
                                ? "No phone version yet. Phones show the main hero."
                                : "No hero background yet. The club slideshow photo is shown.",
                        )}
                    </p>
                )}
            </div>
            <div className="hero-editor-actions">
                <button
                    type="button"
                    className="button primary"
                    disabled={busy}
                    onClick={() => input.current?.click()}
                >
                    <Upload size={16} aria-hidden="true" />
                    {tr(
                        hero
                            ? "Replace the background"
                            : "Add a video or photo",
                    )}
                </button>
                {hero && (
                    <button
                        type="button"
                        className="button secondary"
                        disabled={busy}
                        onClick={remove}
                    >
                        <Trash2 size={16} aria-hidden="true" />
                        {tr("Remove")}
                    </button>
                )}
                <input
                    ref={input}
                    type="file"
                    accept={accepted}
                    hidden
                    onChange={choose}
                />
            </div>
            <small className="hero-editor-hint">
                {tr(
                    mobile
                        ? "Video: MP4 or WebM, 5 to 15 seconds, up to 25 MB, no sound needed. Photo: JPG, PNG or WebP, up to 8 MB, tall format (for example 1080 x 1920)."
                        : "Video: MP4 or WebM, 5 to 15 seconds, up to 25 MB, no sound needed. Photo: JPG, PNG or WebP, up to 8 MB, wide format.",
                )}
            </small>
            {busy && (
                <div className="upload-progress">
                    <div className="upload-progress-label" role="status">
                        <span>
                            {progress < 1 ? tr("Uploading…") : tr("Saving…")}
                        </span>
                        <strong>{Math.round(progress * 100)}%</strong>
                    </div>
                    <div
                        className="upload-progress-bar"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(progress * 100)}
                        aria-label={tr("Uploading…")}
                    >
                        <span style={{ width: `${progress * 100}%` }} />
                    </div>
                </div>
            )}
            {done && (
                <p className="hero-editor-done" role="status">
                    {done}
                </p>
            )}
            {error && (
                <p className="error" role="alert">
                    {error}
                </p>
            )}
        </section>
    );
}

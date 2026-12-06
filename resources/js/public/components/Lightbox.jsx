import React, { useEffect, useRef, useState } from "react";
import Pic from "./Pic";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import { useSite } from "../context";

/**
 * Full-screen photo viewer. Arrow keys, Esc, swiping, thumbnails and the
 * arrow buttons move between photos; clicking the photo (or the zoom button)
 * zooms in and moving the pointer pans. Focus stays inside while it is open.
 */
export default function Lightbox({ photos, index, setIndex, close }) {
    const { locale, tr } = useSite();
    const ref = useRef();
    const touchStart = useRef(null);
    const [zoom, setZoom] = useState(null);
    const step = (by) =>
        setIndex((i) => (i + by + photos.length) % photos.length);

    useEffect(() => {
        const prior = document.activeElement;
        const overflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        ref.current.focus();
        const key = (e) => {
            if (e.key === "Escape") close();
            if (e.key === "ArrowRight") step(1);
            if (e.key === "ArrowLeft") step(-1);
            if (e.key === "Tab") {
                const buttons = ref.current.querySelectorAll("button");
                const first = buttons[0],
                    last = buttons[buttons.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        };
        window.addEventListener("keydown", key);
        return () => {
            document.body.style.overflow = overflow;
            window.removeEventListener("keydown", key);
            prior?.focus();
        };
    }, []);

    /** A new photo starts unzoomed, and its thumbnail scrolls into view. */
    useEffect(() => {
        setZoom(null);
        ref.current
            .querySelector(".lightbox-thumbs [aria-current]")
            ?.scrollIntoView({ inline: "center", block: "nearest" });
    }, [index]);

    const swipeEnd = (event) => {
        if (touchStart.current === null || zoom) return;
        const distance = event.changedTouches[0].clientX - touchStart.current;
        touchStart.current = null;
        if (Math.abs(distance) > 50) step(distance < 0 ? 1 : -1);
    };
    const pointAt = (event) => {
        const box = event.currentTarget.getBoundingClientRect();
        return {
            x: ((event.clientX - box.left) / box.width) * 100,
            y: ((event.clientY - box.top) / box.height) * 100,
        };
    };
    const current = photos[index];
    const caption = current.captions[locale];

    return (
        <div
            className="site-lightbox"
            onClick={(e) => {
                if (e.target === e.currentTarget) close();
            }}
            onTouchStart={(e) => (touchStart.current = e.touches[0].clientX)}
            onTouchEnd={swipeEnd}
            role="dialog"
            aria-modal="true"
            aria-label={tr("Photos")}
            tabIndex={-1}
            ref={ref}
        >
            <div className="lightbox-bar">
                <span className="lightbox-count">
                    {index + 1} / {photos.length}
                </span>
                <button
                    type="button"
                    onClick={() => setZoom(zoom ? null : { x: 50, y: 50 })}
                    aria-label={tr(zoom ? "Zoom out" : "Zoom in")}
                    aria-pressed={Boolean(zoom)}
                >
                    {zoom ? (
                        <ZoomOut size={20} aria-hidden="true" />
                    ) : (
                        <ZoomIn size={20} aria-hidden="true" />
                    )}
                </button>
                <button
                    type="button"
                    className="lightbox-close"
                    onClick={close}
                    aria-label={tr("Close")}
                >
                    <X aria-hidden="true" />
                </button>
            </div>
            <div className="lightbox-stage">
                <button
                    type="button"
                    className="lightbox-previous"
                    onClick={() => step(-1)}
                    aria-label={tr("Previous photo")}
                >
                    <ChevronLeft aria-hidden="true" />
                </button>
                <figure>
                    <div
                        className={
                            "lightbox-frame" + (zoom ? " is-zoomed" : "")
                        }
                        onClick={(event) =>
                            setZoom(zoom ? null : pointAt(event))
                        }
                        onPointerMove={(event) => {
                            if (zoom && event.pointerType === "mouse")
                                setZoom(pointAt(event));
                        }}
                    >
                        <img
                            src={current.url}
                            alt={caption || ""}
                            draggable="false"
                            style={
                                zoom
                                    ? {
                                          transformOrigin: `${zoom.x}% ${zoom.y}%`,
                                      }
                                    : undefined
                            }
                        />
                    </div>
                    {caption && <figcaption>{caption}</figcaption>}
                </figure>
                <button
                    type="button"
                    className="lightbox-next"
                    onClick={() => step(1)}
                    aria-label={tr("Next photo")}
                >
                    <ChevronRight aria-hidden="true" />
                </button>
            </div>
            {photos.length > 1 && (
                <div className="lightbox-thumbs">
                    {photos.map((photo, i) => (
                        <button
                            type="button"
                            key={photo.id}
                            onClick={() => setIndex(i)}
                            aria-label={`${i + 1} / ${photos.length}`}
                            aria-current={i === index ? "true" : undefined}
                        >
                            <Pic
                                sizes="160px"
                                src={photo.url}
                                alt=""
                                loading="lazy"
                            />
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

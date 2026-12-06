import React, { useEffect, useRef, useState } from "react";
import Pic from "./Pic";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useSite } from "../context";
import { contentUrl } from "../../siteWords";
import { prefersReducedMotion } from "../lib";

/** Time each photo stays before the slideshow moves on. */
const DELAY = 4500;

/**
 * Horizontal photo slideshow. It scrolls by itself every few seconds while it
 * is on screen, and stops when the visitor hovers, focuses, pauses it or
 * prefers reduced motion. Swiping, the arrow buttons and the arrow keys all
 * work, and every photo links to its album.
 *
 * @param {{ photos: Array<{ id: number, url: string, captions: object, album: object }> }} props
 */
export default function PhotoSlideshow({ photos }) {
    const { tr, locale, href, text } = useSite();
    const root = useRef(null);
    const track = useRef(null);
    const [active, setActive] = useState(0);
    const [paused, setPaused] = useState(false);
    const [engaged, setEngaged] = useState(false);
    const [visible, setVisible] = useState(false);
    const reduced = prefersReducedMotion();
    const count = photos.length;
    const playing = !reduced && !paused && !engaged && visible && count > 1;

    /** Scrolls so that the slide at `index` sits at the start edge of the track. */
    const goTo = (index) => {
        const element = track.current;
        const slide = element.children[(index + count) % count];
        const box = element.getBoundingClientRect();
        const target = slide.getBoundingClientRect();
        const rtl = getComputedStyle(element).direction === "rtl";
        element.scrollBy({
            left: rtl ? target.right - box.right : target.left - box.left,
            behavior: reduced ? "auto" : "smooth",
        });
    };

    useEffect(() => {
        const element = track.current;
        let frame = null;
        const update = () => {
            frame = null;
            const rtl = getComputedStyle(element).direction === "rtl";
            const box = element.getBoundingClientRect();
            let nearest = 0,
                shortest = Infinity;
            [...element.children].forEach((slide, index) => {
                const target = slide.getBoundingClientRect();
                const distance = Math.abs(
                    rtl ? target.right - box.right : target.left - box.left,
                );
                if (distance < shortest) {
                    shortest = distance;
                    nearest = index;
                }
            });
            setActive(nearest);
        };
        const onScroll = () => {
            if (frame === null) frame = requestAnimationFrame(update);
        };
        element.addEventListener("scroll", onScroll, { passive: true });
        return () => {
            element.removeEventListener("scroll", onScroll);
            if (frame !== null) cancelAnimationFrame(frame);
        };
    }, []);

    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => setVisible(entry.isIntersecting),
            { threshold: 0.35 },
        );
        observer.observe(root.current);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (!playing) return;
        const timer = setTimeout(() => goTo(active + 1), DELAY);
        return () => clearTimeout(timer);
    }, [playing, active]);

    const onKeyDown = (event) => {
        const rtl = getComputedStyle(track.current).direction === "rtl";
        if (event.key === "ArrowRight") goTo(active + (rtl ? -1 : 1));
        if (event.key === "ArrowLeft") goTo(active + (rtl ? 1 : -1));
    };

    return (
        <div
            className="slideshow"
            ref={root}
            role="region"
            aria-roledescription="carousel"
            aria-label={tr("Life at the club")}
            onKeyDown={onKeyDown}
            onMouseEnter={() => setEngaged(true)}
            onMouseLeave={() => setEngaged(false)}
            onFocus={() => setEngaged(true)}
            onBlur={() => setEngaged(false)}
        >
            <div className="slideshow-track" ref={track}>
                {photos.map((photo, index) => (
                    <a
                        key={photo.id}
                        className="slide"
                        href={href(contentUrl(photo.album))}
                        role="group"
                        aria-roledescription="slide"
                        aria-label={`${index + 1} / ${count}`}
                    >
                        <Pic
                            sizes="100vw"
                            src={photo.url}
                            alt={photo.captions[locale] || ""}
                            loading={index < 1 ? "eager" : "lazy"}
                            draggable="false"
                        />
                        <span className="slide-caption">
                            <strong>{text(photo.album).title}</strong>
                            {photo.captions[locale] && (
                                <span>{photo.captions[locale]}</span>
                            )}
                        </span>
                    </a>
                ))}
            </div>
            <div className="slideshow-controls">
                <span className="slideshow-count" aria-live="off">
                    {String(active + 1).padStart(2, "0")}
                    <span> / {String(count).padStart(2, "0")}</span>
                </span>
                <span className="slideshow-progress" aria-hidden="true">
                    <span
                        style={{
                            transform: `scaleX(${(active + 1) / count})`,
                        }}
                    />
                </span>
                {!reduced && (
                    <button
                        type="button"
                        onClick={() => setPaused(!paused)}
                        aria-label={tr(
                            paused ? "Play slideshow" : "Pause slideshow",
                        )}
                    >
                        {paused ? (
                            <Play size={18} aria-hidden="true" />
                        ) : (
                            <Pause size={18} aria-hidden="true" />
                        )}
                    </button>
                )}
                <button
                    type="button"
                    className="slideshow-previous"
                    onClick={() => goTo(active - 1)}
                    aria-label={tr("Previous photo")}
                >
                    <ChevronLeft size={20} aria-hidden="true" />
                </button>
                <button
                    type="button"
                    className="slideshow-next"
                    onClick={() => goTo(active + 1)}
                    aria-label={tr("Next photo")}
                >
                    <ChevronRight size={20} aria-hidden="true" />
                </button>
            </div>
        </div>
    );
}

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Pause, Play, Users } from "lucide-react";
import { siteText } from "./siteWords";

export default function TeamCarousel({ members, locale }) {
    const tr = (key) => siteText(locale, key);
    const touch = useRef(null);
    const [drag, setDrag] = useState(0),
        [touching, setTouching] = useState(false);
    const [size, setSize] = useState(3),
        [step, setStep] = useState(0),
        [animate, setAnimate] = useState(true),
        [paused, setPaused] = useState(false),
        [hover, setHover] = useState(false),
        [focused, setFocused] = useState(false),
        [reduced, setReduced] = useState(false);
    useEffect(() => {
        const motion = matchMedia("(prefers-reduced-motion: reduce)");
        const resize = () => {
            setSize(innerWidth < 900 ? 2 : 3);
            setAnimate(false);
            setStep(0);
        };
        const preference = () => setReduced(motion.matches);
        resize();
        preference();
        window.addEventListener("resize", resize);
        motion.addEventListener("change", preference);
        return () => {
            window.removeEventListener("resize", resize);
            motion.removeEventListener("change", preference);
        };
    }, []);
    const count = Math.ceil(members.length / size);
    const pages = Array.from({ length: count }, (_, page) =>
        members.length <= size
            ? members
            : Array.from(
                  { length: size },
                  (_, i) => members[(page * size + i) % members.length],
              ),
    );
    function next() {
        if (count < 2 || step >= count) return;
        setAnimate(!reduced);
        setStep((value) => (reduced ? (value + 1) % count : value + 1));
    }
    function previous() {
        if (count < 2 || step >= count) return;
        if (step === 0 && !reduced) {
            setAnimate(false);
            setStep(count);
            requestAnimationFrame(() =>
                requestAnimationFrame(() => {
                    setAnimate(true);
                    setStep(count - 1);
                }),
            );
        } else {
            setAnimate(!reduced);
            setStep((value) => (value + count - 1) % count);
        }
    }
    useEffect(() => {
        if (count < 2 || paused || hover || focused || reduced || touching)
            return;
        const timer = setInterval(() => {
            if (!document.hidden) next();
        }, 5000);
        return () => clearInterval(timer);
    }, [count, paused, hover, focused, reduced, step, touching]);
    useEffect(() => {
        setAnimate(false);
        setStep(0);
    }, [members.length, size]);
    if (!members.length) return null;
    return (
        <div
            className="team-carousel"
            role="region"
            aria-roledescription={tr("Carousel")}
            aria-label={tr("Our team")}
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => setHover(false)}
            onFocusCapture={() => setFocused(true)}
            onBlurCapture={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget))
                    setFocused(false);
            }}
        >
            <div
                className="team-window"
                dir="ltr"
                onTouchStart={(e) => {
                    if (e.touches.length !== 1 || step >= count) return;
                    const point = e.touches[0];
                    touch.current = { x: point.clientX, y: point.clientY };
                    setTouching(true);
                }}
                onTouchMove={(e) => {
                    if (!touch.current || e.touches.length !== 1) return;
                    const dx = e.touches[0].clientX - touch.current.x,
                        dy = e.touches[0].clientY - touch.current.y;
                    if (Math.abs(dx) > Math.abs(dy))
                        setDrag(Math.max(-100, Math.min(100, dx)));
                }}
                onTouchEnd={(e) => {
                    const start = touch.current;
                    touch.current = null;
                    setTouching(false);
                    setDrag(0);
                    if (!start || !e.changedTouches.length) return;
                    const dx = e.changedTouches[0].clientX - start.x,
                        dy = e.changedTouches[0].clientY - start.y;
                    if (
                        Math.abs(dx) > 45 &&
                        Math.abs(dx) > Math.abs(dy) * 1.3
                    ) {
                        dx < 0 ? next() : previous();
                    }
                }}
                onTouchCancel={() => {
                    touch.current = null;
                    setTouching(false);
                    setDrag(0);
                }}
            >
                <div
                    className="team-track"
                    style={{
                        transform: `translateX(calc(-${step * 100}% + ${drag}px))`,
                        transition:
                            animate && !reduced && !touching
                                ? "transform 850ms cubic-bezier(.22,.61,.36,1)"
                                : "none",
                    }}
                    onTransitionEnd={(e) => {
                        if (e.target === e.currentTarget && step === count) {
                            setAnimate(false);
                            setStep(0);
                        }
                    }}
                >
                    {[...pages, ...(count > 1 ? [pages[0]] : [])].map(
                        (page, index) => (
                            <div
                                key={index}
                                className="team-group"
                                style={{ "--team-columns": size }}
                                aria-hidden={index !== step}
                            >
                                {page.map((member, slot) => {
                                    const text =
                                        member.translations[locale] || {};
                                    const photo =
                                        member.cover || member.photos?.[0]?.url;
                                    return (
                                        <article
                                            className="team-card"
                                            key={member.id + "-" + slot}
                                            dir={
                                                locale === "ar" ? "rtl" : "ltr"
                                            }
                                        >
                                            <div className="team-portrait">
                                                {photo ? (
                                                    <img
                                                        src={photo}
                                                        alt={text.title}
                                                    />
                                                ) : (
                                                    <Users
                                                        size={64}
                                                        aria-hidden="true"
                                                    />
                                                )}
                                            </div>
                                            <div className="team-card-copy">
                                                <p className="team-role">
                                                    {text.summary}
                                                </p>
                                                <h3>{text.title}</h3>
                                                {text.body && (
                                                    <p className="team-bio">
                                                        {text.body}
                                                    </p>
                                                )}
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        ),
                    )}
                </div>
            </div>
            {count > 1 && (
                <div className="team-controls">
                    <span aria-live={paused || reduced ? "polite" : "off"}>
                        {(step % count) + 1} / {count}
                    </span>
                    <div>
                        <button
                            type="button"
                            onClick={previous}
                            aria-label={tr("Previous team members")}
                        >
                            <ArrowLeft size={20} />
                        </button>
                        {!reduced && (
                            <button
                                type="button"
                                onClick={() => setPaused(!paused)}
                                aria-label={tr(
                                    paused ? "Play carousel" : "Pause carousel",
                                )}
                            >
                                {paused ? (
                                    <Play size={18} />
                                ) : (
                                    <Pause size={18} />
                                )}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={next}
                            aria-label={tr("Next team members")}
                        >
                            <ArrowRight size={20} />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

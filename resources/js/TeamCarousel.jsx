import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { Mail, Phone, Pointer, Users, X } from "lucide-react";
import { siteText } from "./siteWords";

gsap.registerPlugin(ScrollTrigger);

const dialNumber = (number) => number.replace(/[^\d+]/g, "");
const mailAddress = (email) => encodeURIComponent(email).replace("%40", "@");
const prefersStill = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const photoOf = (member) => member.cover || member.photos?.[0]?.url;

/**
 * The details of one team member: photo, role, name, paragraph and how to reach them.
 */
export function TeamDialog({ member, locale, onClose, tr }) {
    const panel = useRef(null),
        backdrop = useRef(null),
        closeButton = useRef(null),
        closing = useRef(false);
    const text = member.translations[locale] || member.translations.fr || {};
    const photo = photoOf(member);
    const email = member.contact_email,
        phone = member.contact_phone;

    const close = useCallback(() => {
        if (closing.current) return;
        closing.current = true;
        if (prefersStill()) {
            onClose();
            return;
        }
        gsap.to(panel.current, {
            autoAlpha: 0,
            y: 16,
            duration: 0.2,
            ease: "power2.in",
        });
        gsap.to(backdrop.current, {
            autoAlpha: 0,
            duration: 0.2,
            onComplete: onClose,
        });
    }, [onClose]);

    useEffect(() => {
        const previous = document.activeElement;
        const html = document.documentElement;
        const overflow = html.style.overflow;
        html.style.overflow = "hidden";
        closeButton.current?.focus();
        if (!prefersStill()) {
            gsap.fromTo(
                backdrop.current,
                { autoAlpha: 0 },
                { autoAlpha: 1, duration: 0.25 },
            );
            gsap.fromTo(
                panel.current,
                { autoAlpha: 0, y: 28, scale: 0.97 },
                {
                    autoAlpha: 1,
                    y: 0,
                    scale: 1,
                    duration: 0.4,
                    ease: "power3.out",
                },
            );
        }
        const onKey = (event) => {
            if (event.key === "Escape") {
                event.stopPropagation();
                close();
                return;
            }
            if (event.key !== "Tab") return;
            const focusable = [
                ...panel.current.querySelectorAll("a[href], button"),
            ];
            if (!focusable.length) return;
            const first = focusable[0],
                last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("keydown", onKey);
            html.style.overflow = overflow;
            previous?.focus?.();
        };
    }, [close]);

    return createPortal(
        <div className="team-dialog" dir={locale === "ar" ? "rtl" : "ltr"}>
            <div
                className="team-dialog-backdrop"
                ref={backdrop}
                onClick={close}
            />
            <div
                className="team-dialog-panel"
                ref={panel}
                role="dialog"
                aria-modal="true"
                aria-labelledby="team-dialog-title"
            >
                <button
                    type="button"
                    ref={closeButton}
                    className="team-dialog-close"
                    onClick={close}
                    aria-label={tr("Close")}
                >
                    <X size={20} aria-hidden="true" />
                </button>
                <div className="team-dialog-scroll">
                    <div className="team-dialog-photo">
                        {photo ? (
                            <img src={photo} alt="" />
                        ) : (
                            <Users size={72} aria-hidden="true" />
                        )}
                    </div>
                    <div className="team-dialog-copy">
                        {text.summary && (
                            <p className="team-role">{text.summary}</p>
                        )}
                        <h3 id="team-dialog-title">{text.title}</h3>
                        {text.body && (
                            <p className="team-dialog-bio">{text.body}</p>
                        )}
                        {(email || phone) && (
                            <div className="team-dialog-contact">
                                <h4>{tr("Contact")}</h4>
                                <ul>
                                    {email && (
                                        <li>
                                            <a
                                                href={`mailto:${mailAddress(email)}`}
                                            >
                                                <Mail
                                                    size={18}
                                                    aria-hidden="true"
                                                />
                                                <span dir="ltr">{email}</span>
                                            </a>
                                        </li>
                                    )}
                                    {phone && (
                                        <li>
                                            <a
                                                href={`tel:${dialNumber(phone)}`}
                                            >
                                                <Phone
                                                    size={18}
                                                    aria-hidden="true"
                                                />
                                                <span dir="ltr">{phone}</span>
                                            </a>
                                        </li>
                                    )}
                                </ul>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>,
        document.body,
    );
}

/**
 * The club team as a slider: cards slide one at a time with a peek of the next one, by
 * arrows, dots, keyboard, touch, trackpad or mouse drag. A card opens the member's details.
 */
export default function TeamCarousel({ members, locale }) {
    const tr = (key) => siteText(locale, key);
    const rtl = locale === "ar";
    const root = useRef(null),
        scroller = useRef(null),
        drag = useRef(null),
        dragged = useRef(false),
        frame = useRef(0);
    const [index, setIndex] = useState(0),
        [positions, setPositions] = useState(1),
        [reduced, setReduced] = useState(false),
        [open, setOpen] = useState(null);
    const closeDialog = useCallback(() => setOpen(null), []);
    const direction = rtl ? -1 : 1;

    const stepSize = () => {
        const cards = scroller.current?.children;
        if (!cards?.length) return 0;
        return cards.length > 1
            ? Math.abs(cards[1].offsetLeft - cards[0].offsetLeft)
            : cards[0].offsetWidth;
    };
    const measure = useCallback(() => {
        const element = scroller.current;
        const step = stepSize();
        if (!element || !step) return;
        const reach = element.scrollWidth - element.clientWidth;
        setPositions(Math.max(1, Math.ceil(reach / step - 0.05) + 1));
    }, []);
    const goTo = (target, instant = false) => {
        const element = scroller.current;
        if (!element) return;
        const clamped = Math.max(0, Math.min(positions - 1, target));
        element.scrollTo({
            left: direction * clamped * stepSize(),
            behavior: instant || reduced ? "auto" : "smooth",
        });
    };
    const settle = () => {
        const element = scroller.current;
        const step = stepSize();
        if (!element || !step) return;
        const reach = element.scrollWidth - element.clientWidth;
        const offset = Math.abs(element.scrollLeft);
        setIndex(
            offset >= reach - 2
                ? positions - 1
                : Math.min(positions - 1, Math.round(offset / step)),
        );
    };

    useEffect(() => {
        const motion = matchMedia("(prefers-reduced-motion: reduce)");
        const update = () => setReduced(motion.matches);
        update();
        motion.addEventListener("change", update);
        return () => motion.removeEventListener("change", update);
    }, []);

    useEffect(() => {
        const element = scroller.current;
        if (!element) return;
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        measure();
        return () => observer.disconnect();
    }, [members.length, measure]);

    useEffect(() => {
        scroller.current?.scrollTo({ left: 0, behavior: "auto" });
        setIndex(0);
    }, [rtl]);

    function onScroll() {
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(settle);
    }

    function startDrag(event) {
        if (event.pointerType !== "mouse" || event.button !== 0) return;
        const element = scroller.current;
        drag.current = { x: event.clientX, start: element.scrollLeft };
        dragged.current = false;
        const move = (e) => {
            const dx = e.clientX - drag.current.x;
            if (Math.abs(dx) > 6 && !dragged.current) {
                dragged.current = true;
                element.classList.add("is-dragging");
            }
            if (dragged.current) element.scrollLeft = drag.current.start - dx;
        };
        const end = () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", end);
            window.removeEventListener("pointercancel", end);
            element.classList.remove("is-dragging");
            if (dragged.current) {
                const step = stepSize();
                goTo(Math.round(Math.abs(element.scrollLeft) / step));
                setTimeout(() => (dragged.current = false), 0);
            }
            drag.current = null;
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", end);
        window.addEventListener("pointercancel", end);
    }

    function onKeyDown(event) {
        const forward = rtl ? "ArrowLeft" : "ArrowRight",
            backward = rtl ? "ArrowRight" : "ArrowLeft";
        if (event.key === forward) {
            event.preventDefault();
            goTo(index + 1);
        } else if (event.key === backward) {
            event.preventDefault();
            goTo(index - 1);
        } else if (event.key === "Home") {
            event.preventDefault();
            goTo(0);
        } else if (event.key === "End") {
            event.preventDefault();
            goTo(positions - 1);
        }
    }

    useGSAP(
        () => {
            const media = gsap.matchMedia();
            media.add("(prefers-reduced-motion: no-preference)", () => {
                gsap.from(".team-card", {
                    autoAlpha: 0,
                    y: 36,
                    duration: 0.8,
                    stagger: 0.09,
                    ease: "power3.out",
                    scrollTrigger: {
                        trigger: root.current,
                        start: "top 82%",
                        once: true,
                    },
                });
            });
            return () => media.revert();
        },
        { scope: root, dependencies: [members.length, locale] },
    );

    if (!members.length) return null;
    return (
        <div
            className="team-carousel"
            ref={root}
            role="region"
            aria-roledescription={tr("Carousel")}
            aria-label={tr("Our team")}
        >
            <div
                className="team-scroller"
                ref={scroller}
                dir={rtl ? "rtl" : "ltr"}
                tabIndex={0}
                role="group"
                aria-label={tr("Team members")}
                onScroll={onScroll}
                onPointerDown={startDrag}
                onKeyDown={onKeyDown}
            >
                {members.map((member) => {
                    const text = member.translations[locale] || {};
                    const photo = photoOf(member);
                    return (
                        <button
                            type="button"
                            className="team-card"
                            key={member.id}
                            aria-haspopup="dialog"
                            aria-labelledby={`team-name-${member.id} team-role-${member.id}`}
                            onClick={() => {
                                if (!dragged.current) setOpen(member);
                            }}
                        >
                            <span className="team-portrait">
                                {photo ? (
                                    <img
                                        src={photo}
                                        alt=""
                                        draggable="false"
                                        loading="lazy"
                                    />
                                ) : (
                                    <Users size={64} aria-hidden="true" />
                                )}
                                <span className="team-open" aria-hidden="true">
                                    <Pointer size={22} />
                                </span>
                            </span>
                            <span className="team-card-copy">
                                <span
                                    className="team-role"
                                    id={`team-role-${member.id}`}
                                >
                                    {text.summary}
                                </span>
                                <span
                                    className="team-name"
                                    id={`team-name-${member.id}`}
                                >
                                    {text.title}
                                </span>
                                {text.body && (
                                    <span className="team-bio">
                                        {text.body}
                                    </span>
                                )}
                            </span>
                        </button>
                    );
                })}
            </div>
            {positions > 1 && (
                <div className="team-controls">
                    <div
                        className="team-dots"
                        role="group"
                        aria-label={tr("Slides")}
                    >
                        {Array.from({ length: positions }, (_, dot) => (
                            <button
                                type="button"
                                key={dot}
                                className={dot === index ? "is-active" : ""}
                                aria-label={`${tr("Slide")} ${dot + 1} ${tr("of")} ${positions}`}
                                aria-current={
                                    dot === index ? "true" : undefined
                                }
                                onClick={() => goTo(dot)}
                            />
                        ))}
                    </div>
                </div>
            )}
            {open && (
                <TeamDialog
                    member={open}
                    locale={locale}
                    onClose={closeDialog}
                    tr={tr}
                />
            )}
        </div>
    );
}

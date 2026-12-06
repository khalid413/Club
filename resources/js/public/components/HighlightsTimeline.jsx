import React, { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useSite } from "../context";

gsap.registerPlugin(ScrollTrigger);

/**
 * "What the club has done" as a vertical timeline with alternating cards.
 *
 * The page keeps scrolling normally. As the visitor scrolls, the line fills, each dot pops
 * in and each card slides in from its own side (mirrored in Arabic); a card photo drifts
 * slightly. On phones the cards stack on one side of the line. With reduced motion the
 * timeline is simply shown.
 */
export default function HighlightsTimeline() {
    const { highlights, locale, formatDate } = useSite();
    const root = useRef(null);
    const label = (item, index) =>
        item.date
            ? formatDate(item.date, { month: "long", year: "numeric" })
            : String(index + 1).padStart(2, "0");
    const month = (item) =>
        item.date ? formatDate(item.date, { month: "long" }) : "";
    const year = (item, index) =>
        item.date
            ? formatDate(item.date, { year: "numeric" })
            : String(index + 1).padStart(2, "0");
    const title = (item) => item.title[locale] || item.title.fr;
    const summary = (item) => item.summary?.[locale] || item.summary?.fr;

    useGSAP(
        () => {
            const media = gsap.matchMedia();
            media.add("(prefers-reduced-motion: no-preference)", () => {
                const rtl = document.documentElement.dir === "rtl";
                const wide = window.matchMedia("(min-width: 901px)").matches;
                gsap.fromTo(
                    ".timeline-fill",
                    { scaleY: 0 },
                    {
                        scaleY: 1,
                        ease: "none",
                        scrollTrigger: {
                            trigger: ".timeline-alt ol",
                            start: "top 65%",
                            end: "bottom 60%",
                            scrub: true,
                        },
                    },
                );
                gsap.utils.toArray(".timeline-item").forEach((item, index) => {
                    const fromStart = index % 2 === 0;
                    const side = (fromStart ? -1 : 1) * (rtl ? -1 : 1);
                    const trigger = {
                        trigger: item,
                        start: "top 85%",
                        once: true,
                    };
                    gsap.from(item.querySelector(".timeline-card"), {
                        autoAlpha: 0,
                        x: wide ? side * 56 : 0,
                        y: wide ? 0 : 36,
                        duration: 0.8,
                        ease: "power3.out",
                        scrollTrigger: trigger,
                    });
                    gsap.from(item.querySelector(".timeline-date"), {
                        autoAlpha: 0,
                        x: wide ? -side * 56 : 0,
                        duration: 0.8,
                        delay: 0.1,
                        ease: "power3.out",
                        scrollTrigger: trigger,
                    });
                    gsap.from(item.querySelector(".timeline-dot"), {
                        scale: 0,
                        duration: 0.5,
                        ease: "back.out(2.4)",
                        scrollTrigger: trigger,
                    });
                    const photo = item.querySelector(".timeline-photo img");
                    if (photo) {
                        gsap.fromTo(
                            photo,
                            { yPercent: -7 },
                            {
                                yPercent: 7,
                                ease: "none",
                                scrollTrigger: {
                                    trigger: item,
                                    start: "top bottom",
                                    end: "bottom top",
                                    scrub: true,
                                },
                            },
                        );
                    }
                });
            });
            return () => media.revert();
        },
        {
            scope: root,
            dependencies: [highlights.length, locale],
            revertOnUpdate: true,
        },
    );

    return (
        <div ref={root} className="timeline-alt">
            <span className="timeline-track" aria-hidden="true">
                <span className="timeline-fill" />
            </span>
            <ol>
                {highlights.map((item, index) => (
                    <li
                        key={index}
                        className={
                            "timeline-item " +
                            (index % 2 === 0 ? "is-start" : "is-end")
                        }
                    >
                        <span className="timeline-dot" aria-hidden="true" />
                        <p className="timeline-date" aria-hidden="true">
                            {month(item) && <span>{month(item)}</span>}
                            <strong>{year(item, index)}</strong>
                        </p>
                        <article className="timeline-card">
                            {item.photo && (
                                <div className="timeline-photo">
                                    <img
                                        src={item.photo}
                                        alt=""
                                        width="800"
                                        height="500"
                                        loading="lazy"
                                        decoding="async"
                                    />
                                </div>
                            )}
                            <div className="timeline-body">
                                <p className="highlight-date">
                                    {label(item, index)}
                                </p>
                                <h3>{title(item)}</h3>
                                {summary(item) && <p>{summary(item)}</p>}
                            </div>
                        </article>
                    </li>
                ))}
            </ol>
        </div>
    );
}

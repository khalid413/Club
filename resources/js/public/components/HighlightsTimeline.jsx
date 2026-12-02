import React, { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useSite } from "../context";
import { reveal } from "../lib";

/** Three highlights or more are worth a pinned, scroll-driven timeline. */
const PINNED_FROM = 3;

/**
 * "What the club has done" as a timeline.
 *
 * - Always: a vertical timeline whose line fills as the visitor scrolls.
 * - With three highlights or more on wide screens: a pinned full-screen
 *   section where scrolling swaps the date, title and text (it snaps to each
 *   highlight). The vertical timeline is hidden there by the CSS.
 * - Reduced motion: the plain vertical timeline, fully drawn.
 */
export default function HighlightsTimeline() {
    const { highlights, locale, formatDate } = useSite();
    const root = useRef(null);
    const pinned = highlights.length >= PINNED_FROM;
    const label = (item, index) =>
        item.date
            ? formatDate(item.date, { month: "long", year: "numeric" })
            : String(index + 1).padStart(2, "0");
    const title = (item) => item.title[locale] || item.title.fr;
    const summary = (item) => item.summary?.[locale] || item.summary?.fr;

    useGSAP(
        () => {
            const media = gsap.matchMedia();
            const drawLine = () => {
                gsap.fromTo(
                    ".timeline-fill",
                    { scaleY: 0 },
                    {
                        scaleY: 1,
                        ease: "none",
                        scrollTrigger: {
                            trigger: ".timeline",
                            start: "top 75%",
                            end: "bottom 55%",
                            scrub: true,
                        },
                    },
                );
            };
            media.add(
                pinned
                    ? "(max-width: 900px) and (prefers-reduced-motion: no-preference)"
                    : "(prefers-reduced-motion: no-preference)",
                () => {
                    drawLine();
                },
            );
            if (pinned) {
                media.add(
                    "(min-width: 901px) and (prefers-reduced-motion: no-preference)",
                    () => {
                        const panels = gsap.utils.toArray(".timeline-panel");
                        const marks = gsap.utils.toArray(".timeline-rail li");
                        const last = panels.length - 1;
                        const show = (index) =>
                            marks.forEach((mark, i) =>
                                mark.classList.toggle("is-active", i === index),
                            );
                        show(0);
                        const timeline = gsap.timeline({
                            defaults: { ease: "power2.inOut" },
                            scrollTrigger: {
                                trigger: ".timeline-stage",
                                start: "top top",
                                end: `+=${last * 100}%`,
                                pin: true,
                                scrub: 0.6,
                                snap: {
                                    snapTo: 1 / last,
                                    duration: { min: 0.2, max: 0.6 },
                                    ease: "power1.inOut",
                                },
                                onUpdate: (self) =>
                                    show(Math.round(self.progress * last)),
                            },
                        });
                        panels.slice(1).forEach((panel, index) => {
                            timeline
                                .to(
                                    panels[index],
                                    { autoAlpha: 0, y: -50, duration: 0.5 },
                                    index + 0.5,
                                )
                                .fromTo(
                                    panel,
                                    { autoAlpha: 0, y: 50 },
                                    { autoAlpha: 1, y: 0, duration: 0.5 },
                                    index + 0.5,
                                );
                        });
                        const refresh = () => ScrollTrigger.refresh();
                        window.addEventListener("load", refresh);
                        return () =>
                            window.removeEventListener("load", refresh);
                    },
                );
            }
            return () => media.revert();
        },
        {
            scope: root,
            dependencies: [highlights.length, locale, pinned],
            revertOnUpdate: true,
        },
    );

    return (
        <div
            ref={root}
            className={pinned ? "timeline-wrap has-stage" : "timeline-wrap"}
        >
            <div className="site-container timeline-inner">
                <div className="timeline">
                    <span className="timeline-track" aria-hidden="true">
                        <span className="timeline-fill" />
                    </span>
                    <ol>
                        {highlights.map((item, index) => (
                            <li key={index} {...reveal(index)}>
                                <p className="highlight-date">
                                    {label(item, index)}
                                </p>
                                <h3>{title(item)}</h3>
                                {summary(item) && <p>{summary(item)}</p>}
                            </li>
                        ))}
                    </ol>
                </div>
            </div>
            {pinned && (
                <div className="timeline-stage">
                    {highlights.map((item, index) => (
                        <article className="timeline-panel" key={index}>
                            <p className="timeline-label">
                                {label(item, index)}
                            </p>
                            <div>
                                <h3>{title(item)}</h3>
                                {summary(item) && <p>{summary(item)}</p>}
                            </div>
                        </article>
                    ))}
                    <ol className="timeline-rail" aria-hidden="true">
                        {highlights.map((item, index) => (
                            <li key={index}>{label(item, index)}</li>
                        ))}
                    </ol>
                </div>
            )}
        </div>
    );
}

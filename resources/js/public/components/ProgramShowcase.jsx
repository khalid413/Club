import React, { useRef } from "react";
import Pic from "./Pic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowRight } from "lucide-react";
import { useSite } from "../context";
import { contentUrl } from "../../siteWords";

const tints = ["#061a38", "#0a2a5c", "#0b3a7c", "#0c4a9e"];

/**
 * Full-screen showcase of the programmes. On wide screens it pins to the
 * viewport and each programme wipes over the previous one as the visitor
 * scrolls, snapping to each panel. Phones and visitors who prefer reduced
 * motion get the plain list instead (the CSS hides this section for them).
 */
export default function ProgramShowcase({ programs }) {
    const { tr, href, text, cover } = useSite();
    const root = useRef(null);

    useGSAP(
        () => {
            const media = gsap.matchMedia();
            media.add(
                "(min-width: 901px) and (prefers-reduced-motion: no-preference)",
                () => {
                    const panels = gsap.utils.toArray(".showcase-panel");
                    const marks = gsap.utils.toArray(".showcase-progress li");
                    const last = panels.length - 1;
                    if (last < 1) return;
                    const show = (index) =>
                        marks.forEach((mark, i) =>
                            mark.classList.toggle("is-active", i === index),
                        );
                    show(0);
                    gsap.set(panels.slice(1), {
                        clipPath: "inset(100% 0 0 0)",
                    });

                    const timeline = gsap.timeline({
                        defaults: { ease: "power2.inOut" },
                        scrollTrigger: {
                            trigger: root.current,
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
                                panel,
                                { clipPath: "inset(0% 0 0 0)", duration: 1 },
                                index,
                            )
                            .fromTo(
                                panel.querySelector("img"),
                                { scale: 1.2 },
                                { scale: 1, duration: 1 },
                                index,
                            )
                            .to(
                                panels[index].querySelector(".showcase-copy"),
                                { autoAlpha: 0, y: -40, duration: 0.5 },
                                index,
                            )
                            .fromTo(
                                panel.querySelector(".showcase-copy"),
                                { autoAlpha: 0, y: 40 },
                                { autoAlpha: 1, y: 0, duration: 0.6 },
                                index + 0.4,
                            );
                    });
                    const refresh = () => ScrollTrigger.refresh();
                    window.addEventListener("load", refresh);
                    return () => window.removeEventListener("load", refresh);
                },
            );
            return () => media.revert();
        },
        {
            scope: root,
            dependencies: [programs.length],
            revertOnUpdate: true,
        },
    );

    return (
        <div className="program-showcase" ref={root}>
            {programs.map((program, index) => (
                <article
                    className="showcase-panel"
                    key={program.id}
                    style={{ "--tint": tints[index % tints.length] }}
                >
                    <figure className="showcase-figure">
                        <Pic
                            src={
                                cover(program) || "/images/club/club-logo.webp"
                            }
                            alt=""
                            loading="lazy"
                        />
                    </figure>
                    <div className="showcase-copy">
                        <span className="showcase-number">
                            {String(index + 1).padStart(2, "0")}
                        </span>
                        <h3>{text(program).title}</h3>
                        <p>{text(program).summary}</p>
                        <a
                            className="site-button white"
                            href={href(contentUrl(program))}
                        >
                            {tr("Read more")}
                            <ArrowRight size={18} aria-hidden="true" />
                        </a>
                    </div>
                </article>
            ))}
            <ol className="showcase-progress" aria-hidden="true">
                {programs.map((program) => (
                    <li key={program.id}>{text(program).title}</li>
                ))}
            </ol>
        </div>
    );
}

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const ease = "power3.out";
const hiddenImage = { clipPath: "inset(0 0 100% 0)", scale: 1.12 };
const shownImage = {
    clipPath: "inset(0 0 0% 0)",
    scale: 1,
    duration: 1.2,
    ease: "power3.inOut",
};

/**
 * Animates every `[data-reveal]` element of the public site.
 * The hero plays one timeline on load and its photo drifts while scrolling;
 * everything else reveals in staggered batches as it enters the viewport.
 * Visitors who prefer reduced motion get the plain, fully visible page.
 *
 * @param {unknown[]} dependencies Values that, when changed, re-run the animations.
 */
export function useSiteMotion(dependencies) {
    useGSAP(
        () => {
            const media = gsap.matchMedia();
            media.add("(prefers-reduced-motion: no-preference)", () => {
                const hero = document.querySelector(".site-hero");
                const all = gsap.utils.toArray("[data-reveal]");
                const inHero = (element) => hero?.contains(element);
                const isImage = (element) =>
                    element.getAttribute("data-reveal") === "image";
                const imageOf = (element) => element.querySelector("img");

                const heroText = all.filter(
                    (element) => inHero(element) && !isImage(element),
                );
                const heroFigure = all.find(
                    (element) => inHero(element) && isImage(element),
                );
                const later = all.filter((element) => !inHero(element));
                const laterText = later.filter((element) => !isImage(element));
                const laterImages = later.filter(isImage);

                gsap.set(heroText, { autoAlpha: 0, y: 32 });
                gsap.set(laterText, { autoAlpha: 0, y: 28 });
                gsap.set(laterImages.map(imageOf), hiddenImage);

                const intro = gsap.timeline({ defaults: { ease } });
                intro.to(
                    heroText,
                    { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.12 },
                    0.1,
                );
                if (heroFigure) {
                    const image = imageOf(heroFigure);
                    intro.fromTo(
                        image,
                        { clipPath: hiddenImage.clipPath, scale: 1.25 },
                        {
                            clipPath: shownImage.clipPath,
                            scale: 1.15,
                            duration: 1.3,
                            ease: shownImage.ease,
                        },
                        0,
                    );
                    gsap.fromTo(
                        image,
                        { yPercent: -5 },
                        {
                            yPercent: 5,
                            ease: "none",
                            scrollTrigger: {
                                trigger: heroFigure,
                                start: "top top",
                                end: "bottom top",
                                scrub: true,
                            },
                        },
                    );
                }

                const batchOptions = { start: "top 92%", once: true };
                if (laterText.length) {
                    ScrollTrigger.batch(laterText, {
                        ...batchOptions,
                        onEnter: (batch) =>
                            gsap.to(batch, {
                                autoAlpha: 1,
                                y: 0,
                                duration: 0.8,
                                stagger: 0.09,
                                ease,
                                overwrite: true,
                            }),
                    });
                }
                if (laterImages.length) {
                    ScrollTrigger.batch(laterImages, {
                        ...batchOptions,
                        onEnter: (batch) =>
                            gsap.to(batch.map(imageOf), {
                                ...shownImage,
                                stagger: 0.09,
                                overwrite: true,
                            }),
                    });
                }

                const refresh = () => ScrollTrigger.refresh();
                window.addEventListener("load", refresh);
                return () => window.removeEventListener("load", refresh);
            });
            return () => media.revert();
        },
        { dependencies, revertOnUpdate: true },
    );
}

/**
 * Animates the phone menu with one timeline played forwards to open and
 * backwards to close, so closing is an exact mirror of opening: the toggle's
 * lines become a cross, the panel and its links slide in and the backdrop fades.
 * The timeline only exists on phone widths; on desktop the menu is left alone.
 *
 * @param {boolean} open Whether the menu is open.
 * @param {{ nav: React.RefObject<HTMLElement>, toggle: React.RefObject<HTMLElement> }} refs
 */
export function useMenuMotion(open, { nav, toggle }) {
    const timeline = useRef(null);

    useGSAP(
        () => {
            const media = gsap.matchMedia();
            media.add("(max-width: 900px)", () => {
                const panel = nav.current;
                const backdrop = document.querySelector(
                    ".mobile-menu-backdrop",
                );
                const items = gsap.utils.toArray(
                    panel.querySelectorAll(
                        ".mobile-menu-primary a, .mobile-menu-secondary a, .mobile-menu-account > *",
                    ),
                );
                const [top, middle, bottom] =
                    toggle.current.querySelectorAll("line");
                gsap.set(top, { svgOrigin: "12 6" });
                gsap.set(middle, { svgOrigin: "12 12" });
                gsap.set(bottom, { svgOrigin: "12 18" });

                const tween = gsap.timeline({
                    paused: true,
                    defaults: { ease: "power3.out" },
                });
                tween
                    .fromTo(
                        panel,
                        { autoAlpha: 0, y: -12 },
                        {
                            autoAlpha: 1,
                            y: 0,
                            duration: 0.45,
                            ease: "sine.inOut",
                        },
                        0,
                    )
                    .fromTo(
                        backdrop,
                        { autoAlpha: 0 },
                        { autoAlpha: 1, duration: 0.45, ease: "sine.inOut" },
                        0,
                    )
                    .fromTo(
                        items,
                        { autoAlpha: 0, y: 12 },
                        { autoAlpha: 1, y: 0, duration: 0.25, stagger: 0.02 },
                        0.04,
                    )
                    .to(
                        top,
                        {
                            y: 6,
                            rotation: 45,
                            duration: 0.28,
                            ease: "power3.inOut",
                        },
                        0,
                    )
                    .to(middle, { scaleX: 0, autoAlpha: 0, duration: 0.14 }, 0)
                    .to(
                        bottom,
                        {
                            y: -6,
                            rotation: -45,
                            duration: 0.28,
                            ease: "power3.inOut",
                        },
                        0,
                    );
                timeline.current = tween;
                return () => {
                    timeline.current = null;
                };
            });
            return () => media.revert();
        },
        { scope: toggle },
    );

    useEffect(() => {
        const tween = timeline.current;
        if (!tween) return;
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
            tween.progress(open ? 1 : 0);
        } else if (open) {
            tween.timeScale(1).play();
        } else {
            tween.timeScale(2).reverse();
        }
    }, [open]);
}

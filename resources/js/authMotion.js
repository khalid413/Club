import { useCallback, useEffect, useRef } from "react";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** GSAP is loaded on demand so the sign-in page paints before the library arrives. */
let gsapPromise = null;
function loadGsap() {
    gsapPromise ??= import("gsap").then((module) => module.gsap);
    return gsapPromise;
}

/**
 * Motion for the sign-in and registration pages.
 * The content rises in on load and whenever the mode or the ticket changes, and
 * `leave` fades it out first, so switching pages never cuts abruptly.
 * Only opacity and transform are animated, which keeps it on the GPU.
 *
 * @param {unknown} key Value that changes when the visible form changes.
 * @returns {{ scope: React.RefObject<HTMLElement>, leave: (action: () => void) => void }}
 */
export function useAuthMotion(key) {
    const scope = useRef(null);
    const leaving = useRef(false);
    const first = useRef(true);

    useEffect(() => {
        /* The first paint is animated by CSS, so no hidden frame waits for GSAP to download. */
        if (first.current) {
            first.current = false;
            return;
        }
        if (reduced() || !scope.current) return;
        let tween;
        let cancelled = false;
        loadGsap().then((gsap) => {
            if (cancelled || !scope.current) return;
            const items = scope.current.querySelectorAll(
                ".auth-form-wrap > *, .auth-form-wrap form > *",
            );
            tween = gsap.fromTo(
                items,
                { autoAlpha: 0, y: 16 },
                {
                    autoAlpha: 1,
                    y: 0,
                    duration: 0.55,
                    stagger: 0.04,
                    ease: "power3.out",
                    clearProps: "opacity,visibility,transform",
                },
            );
            const wrap = scope.current.querySelector(".auth-form-wrap");
            gsap.killTweensOf(wrap);
            gsap.set(wrap, { clearProps: "opacity,visibility,transform" });
        });
        return () => {
            cancelled = true;
            tween?.progress(1);
        };
    }, [key]);

    const leave = useCallback((action) => {
        if (reduced() || leaving.current || !scope.current) {
            action();
            return;
        }
        leaving.current = true;
        let done = false;
        const finish = () => {
            if (done) return;
            done = true;
            leaving.current = false;
            action();
        };
        /* Browsers pause animation frames in background tabs, so never let the fade-out block the switch. */
        setTimeout(finish, 450);
        loadGsap().then((gsap) => {
            const wrap = scope.current?.querySelector(".auth-form-wrap");
            if (!wrap || done) return;
            gsap.to(wrap, {
                autoAlpha: 0,
                y: -10,
                duration: 0.2,
                ease: "power2.in",
                onComplete: finish,
            });
        });
    }, []);

    return { scope, leave };
}

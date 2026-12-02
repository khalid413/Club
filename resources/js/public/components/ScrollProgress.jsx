import React, { useEffect, useRef } from "react";

/**
 * Thin line at the top of the page showing how far the visitor has read.
 * It only changes `transform`, so it never forces a layout.
 */
export default function ScrollProgress() {
    const bar = useRef(null);
    useEffect(() => {
        let frame = null;
        const update = () => {
            frame = null;
            const scrollable =
                document.documentElement.scrollHeight - innerHeight;
            const progress =
                scrollable > 0 ? Math.min(1, window.scrollY / scrollable) : 0;
            bar.current.style.transform = `scaleX(${progress})`;
        };
        const request = () => {
            if (frame === null) frame = requestAnimationFrame(update);
        };
        update();
        window.addEventListener("scroll", request, { passive: true });
        window.addEventListener("resize", request);
        return () => {
            window.removeEventListener("scroll", request);
            window.removeEventListener("resize", request);
            if (frame !== null) cancelAnimationFrame(frame);
        };
    }, []);
    return <div className="scroll-progress" ref={bar} aria-hidden="true" />;
}

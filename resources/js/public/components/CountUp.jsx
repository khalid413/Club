import React, { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../lib";

/**
 * Counts from 0 to `value` the first time the number becomes visible.
 * Screen readers always get the final value.
 */
export default function CountUp({
    value,
    format = (number) => String(number),
}) {
    const ref = useRef(null);
    const [current, setCurrent] = useState(() =>
        prefersReducedMotion() ? value : 0,
    );
    useEffect(() => {
        if (prefersReducedMotion()) {
            setCurrent(value);
            return;
        }
        let frame = null;
        const run = () => {
            const start = performance.now(),
                duration = 1600;
            const step = (now) => {
                const progress = Math.min(1, (now - start) / duration);
                const eased = 1 - Math.pow(1 - progress, 3);
                setCurrent(Math.round(value * eased));
                if (progress < 1) frame = requestAnimationFrame(step);
            };
            frame = requestAnimationFrame(step);
        };
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    observer.disconnect();
                    run();
                }
            },
            { threshold: 0.4 },
        );
        observer.observe(ref.current);
        return () => {
            observer.disconnect();
            if (frame !== null) cancelAnimationFrame(frame);
        };
    }, [value]);
    return (
        <span ref={ref} className="count-up">
            <span aria-hidden="true">{format(current)}</span>
            <span className="visually-hidden">{format(value)}</span>
        </span>
    );
}

import React from "react";

/**
 * Endless strip of club keywords (programmes, events, city) that scrolls under the hero.
 *
 * @param {{ items: string[], label: string }} props
 */
export default function Ticker({ items, label }) {
    const words = items.filter(Boolean);
    if (!words.length) {
        return null;
    }
    const repeats = Math.max(2, Math.ceil(8 / words.length));
    const run = Array.from({ length: repeats }, () => words).flat();
    const track = (hidden) => (
        <ul className="ticker-run" aria-hidden={hidden || undefined}>
            {run.map((word, index) => (
                <li key={index} className={index % 2 ? "is-outline" : ""}>
                    <span>{word}</span>
                    <i aria-hidden="true" />
                </li>
            ))}
        </ul>
    );
    return (
        <section className="site-ticker" aria-label={label}>
            <div className="ticker-track">
                {track(false)}
                {track(true)}
            </div>
        </section>
    );
}

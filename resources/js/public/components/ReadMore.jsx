import React, { useState } from "react";
import { useSite } from "../context";

/** A prose block that collapses to a few lines when the text is long. */
export default function ReadMore({ paragraphs, limit = 420 }) {
    const { tr } = useSite();
    const [open, setOpen] = useState(false);
    const long = paragraphs.join("").length > limit;
    return (
        <>
            <div
                className={"site-prose" + (long && !open ? " is-clamped" : "")}
            >
                {paragraphs.map((part, i) => (
                    <p key={i}>{part}</p>
                ))}
            </div>
            {long && (
                <button
                    type="button"
                    className="read-more"
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                >
                    {tr(open ? "Read less" : "Read more")}
                </button>
            )}
        </>
    );
}

import React from "react";
import { useSite } from "../context";
import Intro from "../components/Intro";

/** Privacy notice. */
export default function Privacy() {
    const { tr, text, page } = useSite();
    const notice = page("privacy");
    return (
        <div className="site-container">
            <Intro
                eyebrow={tr("Privacy")}
                title={text(notice).title}
                description={text(notice).summary}
            />
            <div className="site-prose">
                {(text(notice).body || "").split("\n\n").map((p, i) => (
                    <p key={i}>{p}</p>
                ))}
            </div>
        </div>
    );
}

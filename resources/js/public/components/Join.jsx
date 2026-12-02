import React from "react";
import { ArrowRight } from "lucide-react";
import { useSite } from "../context";
import { reveal } from "../lib";
import SplitHeading from "./SplitHeading";

const steps = [
    [
        "Apply online",
        "Fill in the short form with your name and contact details.",
    ],
    [
        "Get your QR pass",
        "Once the team validates your request, your pass appears in your member space.",
    ],
    [
        "Come to an event",
        "Reserve your place and show your pass at the entrance.",
    ],
];

/** "How to join" call to action closing most pages. */
export default function Join() {
    const { tr, joinLink, joinLabel } = useSite();
    return (
        <section className="site-join">
            <div className="site-container join-grid">
                <div {...reveal()}>
                    <SplitHeading>{tr("How to join the club")}</SplitHeading>
                    <p>
                        {tr(
                            "Membership is open to young people who want to take part. It takes three steps.",
                        )}
                    </p>
                    <a className="site-button white" href={joinLink}>
                        {joinLabel}
                        <ArrowRight size={18} aria-hidden="true" />
                    </a>
                </div>
                <ol className="join-steps">
                    {steps.map(([title, body], index) => (
                        <li key={title} {...reveal(index)}>
                            <strong>{tr(title)}</strong>
                            <span>{tr(body)}</span>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}

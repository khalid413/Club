import React from "react";
import { ArrowRight } from "lucide-react";
import { reveal } from "../lib";

/** Section title with an optional "see all" link. */
export default function SectionHead({ title, link, label, children }) {
    return (
        <div className="section-heading" {...reveal()}>
            <div>
                <h2>{title}</h2>
                {children}
            </div>
            {link && (
                <a className="site-text-link" href={link}>
                    {label}
                    <ArrowRight size={16} aria-hidden="true" />
                </a>
            )}
        </div>
    );
}

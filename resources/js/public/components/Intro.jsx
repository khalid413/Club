import React from "react";
import { useSite } from "../context";
import { clubName, reveal } from "../lib";
import SplitHeading from "./SplitHeading";

/** Page title block with a breadcrumb. */
export default function Intro({ eyebrow, title, description }) {
    const { href } = useSite();
    return (
        <header className="site-intro" {...reveal()}>
            <p className="site-crumbs">
                <a href={href("/")}>{clubName}</a>
                <span aria-hidden="true">/</span>
                <span>{eyebrow}</span>
            </p>
            <SplitHeading as="h1">{title}</SplitHeading>
            {description && <p className="site-lead">{description}</p>}
        </header>
    );
}

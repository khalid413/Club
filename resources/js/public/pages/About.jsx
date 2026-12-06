import React from "react";
import Pic from "../components/Pic";
import { useSite } from "../context";
import { clubName, reveal } from "../lib";
import TeamCarousel from "../../TeamCarousel";
import SplitHeading from "../components/SplitHeading";
import SectionHead from "../components/SectionHead";
import Facts from "../components/Facts";
import HighlightsTimeline from "../components/HighlightsTimeline";
import Join from "../components/Join";

/** About page: intro, key figures, mission sections, timeline and team. */
export default function About() {
    const { tr, href, text, cover, list, page, locale, highlights } = useSite();
    const about = page("about");
    const sections = list("about-section");
    return (
        <>
            <section className="about-hero">
                <div className="about-hero-media" aria-hidden="true">
                    <div className="parallax-layer" data-parallax="top">
                        <Pic
                            sizes="100vw"
                            src={cover(about)}
                            alt=""
                            fetchPriority="high"
                        />
                    </div>
                </div>
                <div className="site-container about-hero-inner">
                    <p className="site-crumbs" {...reveal(0)}>
                        <a href={href("/")}>{clubName}</a>
                        <span aria-hidden="true">/</span>
                        <span>{tr("About")}</span>
                    </p>
                    <SplitHeading as="h1">{text(about).title}</SplitHeading>
                    <p className="site-lead" {...reveal(1)}>
                        {text(about).summary}
                    </p>
                    <Facts className="about-hero-facts" />
                </div>
            </section>
            <section className="site-container site-section editorial-grid">
                {sections
                    .filter((item) => item.slug !== "team")
                    .map((item, index) => (
                        <article key={item.id} {...reveal(index)}>
                            <span
                                className="editorial-number"
                                aria-hidden="true"
                            >
                                {String(index + 1).padStart(2, "0")}
                            </span>
                            <h2>{text(item).title}</h2>
                            <p className="about-section-copy">
                                {text(item).summary}
                            </p>
                            {text(item).body && (
                                <p className="about-section-copy">
                                    {text(item).body}
                                </p>
                            )}
                        </article>
                    ))}
            </section>
            {highlights.length > 0 && (
                <section className="about-highlights">
                    <div className="site-container about-highlights-head">
                        <SectionHead title={tr("What the club has done")} />
                    </div>
                    <div className="site-container timeline-inner">
                        <HighlightsTimeline />
                    </div>
                </section>
            )}
            <div className="site-container">
                <section id="team" className="about-team site-section">
                    {sections
                        .filter((item) => item.slug === "team")
                        .map((item) => (
                            <SectionHead key={item.id} title={text(item).title}>
                                <p className="site-lead about-section-copy">
                                    {text(item).summary}
                                </p>
                                {text(item).body && (
                                    <p className="about-section-copy">
                                        {text(item).body}
                                    </p>
                                )}
                            </SectionHead>
                        ))}
                    <div {...reveal()}>
                        <TeamCarousel members={list("team")} locale={locale} />
                    </div>
                </section>
            </div>
            <Join />
        </>
    );
}

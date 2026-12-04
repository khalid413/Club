import React, { useState } from "react";
import Pic from "../components/Pic";
import { ArrowRight } from "lucide-react";
import { useSite } from "../context";
import { contentUrl } from "../../siteWords";
import { clubName, reveal } from "../lib";
import SplitHeading from "../components/SplitHeading";
import SectionHead from "../components/SectionHead";
import Cards from "../components/Cards";
import Lightbox from "../components/Lightbox";
import Join from "../components/Join";

/** One programme: navy hero with a large photo, the text, and the other programmes. */
export default function ProgramDetail({ record }) {
    const { tr, href, text, cover, locale, list, joinLink, joinLabel } =
        useSite();
    const [photo, setPhoto] = useState(null);
    const programs = list("program");
    const number = programs.findIndex((program) => program.id === record.id);
    const others = programs.filter((program) => program.id !== record.id);
    const paragraphs = (text(record).body || "").split("\n\n").filter(Boolean);
    return (
        <>
            <section className="page-hero program-hero">
                <div className="site-container program-hero-grid">
                    <div className="page-hero-inner">
                        <p className="site-crumbs" {...reveal(0)}>
                            <a href={href("/")}>{clubName}</a>
                            <span aria-hidden="true">/</span>
                            <a href={href("/programs")}>{tr("Programs")}</a>
                        </p>
                        {number >= 0 && (
                            <span
                                className="program-big-number on-dark"
                                aria-hidden="true"
                            >
                                {String(number + 1).padStart(2, "0")}
                            </span>
                        )}
                        <SplitHeading as="h1">
                            {text(record).title}
                        </SplitHeading>
                        <p className="site-lead" {...reveal(1)}>
                            {text(record).summary}
                        </p>
                        <div className="site-hero-actions" {...reveal(2)}>
                            <a className="site-button white" href={joinLink}>
                                {joinLabel}
                                <ArrowRight size={18} aria-hidden="true" />
                            </a>
                            <a
                                className="site-text-link on-dark"
                                href={href("/programs")}
                            >
                                {tr("All programmes")}
                            </a>
                        </div>
                    </div>
                    <figure
                        className="program-hero-media"
                        {...reveal(1, "image")}
                    >
                        <div className="parallax-layer" data-parallax>
                            <Pic sizes="100vw"
                                src={
                                    cover(record) ||
                                    "/images/club/club-logo.webp"
                                }
                                alt={text(record).title}
                                fetchPriority="high"
                            />
                        </div>
                    </figure>
                </div>
            </section>
            <section className="site-container program-body">
                <div className="program-prose" {...reveal()}>
                    {paragraphs.map((part, index) => (
                        <p key={index}>{part}</p>
                    ))}
                </div>
                <aside className="program-aside" {...reveal(1)}>
                    <h2>{tr("Take part")}</h2>
                    <p>
                        {tr(
                            "Join the club, then reserve your place from your member space.",
                        )}
                    </p>
                    <a className="site-button" href={joinLink}>
                        {joinLabel}
                        <ArrowRight size={18} aria-hidden="true" />
                    </a>
                    {programs.length > 1 && (
                        <ol className="program-aside-list">
                            {programs.map((program, index) => (
                                <li key={program.id}>
                                    <a
                                        href={href(contentUrl(program))}
                                        aria-current={
                                            program.id === record.id
                                                ? "page"
                                                : undefined
                                        }
                                    >
                                        <span>
                                            {String(index + 1).padStart(2, "0")}
                                        </span>
                                        {text(program).title}
                                    </a>
                                </li>
                            ))}
                        </ol>
                    )}
                </aside>
            </section>
            {record.photos.length > 0 && (
                <section className="site-container program-gallery">
                    <div className="site-gallery">
                        {record.photos.map((p, i) => (
                            <button
                                key={p.id}
                                onClick={() => setPhoto(i)}
                                aria-label={p.captions[locale]}
                            >
                                <Pic
                                    src={p.url}
                                    alt={p.captions[locale]}
                                    loading="lazy"
                                />
                            </button>
                        ))}
                    </div>
                    {photo !== null && (
                        <Lightbox
                            photos={record.photos}
                            index={photo}
                            setIndex={setPhoto}
                            close={() => setPhoto(null)}
                        />
                    )}
                </section>
            )}
            {others.length > 0 && (
                <section className="site-band">
                    <div className="site-container site-section">
                        <SectionHead
                            title={tr("Other programmes")}
                            link={href("/programs")}
                            label={tr("All programmes")}
                        />
                        <Cards records={others} />
                    </div>
                </section>
            )}
            <Join />
        </>
    );
}

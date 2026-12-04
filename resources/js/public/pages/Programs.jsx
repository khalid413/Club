import React from "react";
import Pic from "../components/Pic";
import { ArrowRight } from "lucide-react";
import { useSite } from "../context";
import { contentUrl } from "../../siteWords";
import { clubName, emptyMessages, intros, reveal } from "../lib";
import SplitHeading from "../components/SplitHeading";
import Join from "../components/Join";

/**
 * Programmes listing: a navy hero with shortcuts, then one large alternating
 * row per programme (photo with parallax on one side, text on the other).
 */
export default function Programs() {
    const { tr, href, text, cover, list } = useSite();
    const programs = list("program");
    return (
        <>
            <section className="page-hero programs-hero">
                <div className="site-container page-hero-inner">
                    <p className="site-crumbs" {...reveal(0)}>
                        <a href={href("/")}>{clubName}</a>
                        <span aria-hidden="true">/</span>
                        <span>{tr("Programs")}</span>
                    </p>
                    <SplitHeading as="h1">
                        {tr(intros.programs[0])}
                    </SplitHeading>
                    <p className="site-lead" {...reveal(1)}>
                        {tr(intros.programs[1])}
                    </p>
                </div>
                {programs.length > 1 && (
                    <div className="site-container">
                        <ol className="programs-tiles" {...reveal(2)}>
                            {programs.map((program, index) => (
                                <li key={program.id}>
                                    <a href={"#" + program.slug}>
                                        <Pic sizes="(max-width: 700px) 50vw, 240px"
                                            src={
                                                cover(program) ||
                                                "/images/club/club-logo.webp"
                                            }
                                            alt=""
                                            loading="lazy"
                                        />
                                        <span className="tile-number">
                                            {String(index + 1).padStart(2, "0")}
                                        </span>
                                        <span className="tile-title">
                                            {text(program).title}
                                        </span>
                                    </a>
                                </li>
                            ))}
                        </ol>
                    </div>
                )}
            </section>
            <section className="site-container program-rows">
                {programs.length ? (
                    programs.map((program, index) => (
                        <article
                            className="program-row"
                            id={program.slug}
                            key={program.id}
                        >
                            <a
                                className="program-media"
                                href={href(contentUrl(program))}
                                tabIndex={-1}
                                aria-hidden="true"
                                {...reveal(0, "image")}
                            >
                                <div className="parallax-layer" data-parallax>
                                    <Pic sizes="(max-width: 700px) 100vw, 50vw"
                                        src={
                                            cover(program) ||
                                            "/images/club/club-logo.webp"
                                        }
                                        alt=""
                                        loading="lazy"
                                    />
                                </div>
                            </a>
                            <div className="program-copy" {...reveal(1)}>
                                <span
                                    className="program-big-number"
                                    aria-hidden="true"
                                >
                                    {String(index + 1).padStart(2, "0")}
                                </span>
                                <h2>{text(program).title}</h2>
                                <p>{text(program).summary}</p>
                                <a
                                    className="site-button"
                                    href={href(contentUrl(program))}
                                >
                                    {tr("Discover the programme")}
                                    <ArrowRight size={18} aria-hidden="true" />
                                </a>
                            </div>
                        </article>
                    ))
                ) : (
                    <p className="site-empty">{tr(emptyMessages.programs)}</p>
                )}
            </section>
            <Join />
        </>
    );
}

import React from "react";
import Pic from "../components/Pic";
import { ArrowRight } from "lucide-react";
import { useSite } from "../context";
import { contentUrl } from "../../siteWords";
import { clubName, reveal } from "../lib";
import SectionHead from "../components/SectionHead";
import Facts from "../components/Facts";
import Highlights from "../components/Highlights";
import Agenda from "../components/Agenda";
import Cards from "../components/Cards";
import Join from "../components/Join";
import SplitHeading from "../components/SplitHeading";
import ProgramShowcase from "../components/ProgramShowcase";
import PhotoSlideshow from "../components/PhotoSlideshow";

/** Landing page: hero, programmes, agenda, highlights, photos and news. */
export default function Home() {
    const {
        tr,
        href,
        text,
        cover,
        list,
        page,
        city,
        locale,
        joinLink,
        joinLabel,
        highlights,
        isUpcoming,
    } = useSite();
    const home = page("home"),
        about = page("about");
    const programs = list("program").slice(0, 4);
    const upcoming = list("activity").filter(isUpcoming);
    const albumPhotos = list("album").flatMap((a) =>
        a.photos.map((p) => ({ ...p, album: a })),
    );
    return (
        <>
            <section className="site-hero">
                <div className="site-container hero-grid">
                    <div className="hero-wording">
                        <p className="hero-kicker" {...reveal(0)}>
                            {clubName}
                            {city && <span>{city}</span>}
                        </p>
                        <SplitHeading as="h1">{text(home).title}</SplitHeading>
                        <p className="site-lead" {...reveal(2)}>
                            {text(home).summary}
                        </p>
                        <div className="site-hero-actions" {...reveal(3)}>
                            <a className="site-button" href={joinLink}>
                                {joinLabel}
                                <ArrowRight size={18} aria-hidden="true" />
                            </a>
                            <a className="site-text-link" href={href("/about")}>
                                {tr("About the club")}
                            </a>
                        </div>
                    </div>
                    <figure className="hero-figure" {...reveal(1, "image")}>
                        <Pic sizes="100vw"
                            src={cover(home)}
                            alt={tr("Members of the club during a meeting")}
                            fetchPriority="high"
                        />
                    </figure>
                </div>
                <div className="hero-facts">
                    <div className="site-container">
                        <Facts />
                    </div>
                </div>
            </section>
            <section className="site-container site-section home-about">
                <h2 {...reveal()}>{tr("Who we are")}</h2>
                <div {...reveal(1)}>
                    <p className="site-lead">{text(about).summary}</p>
                    <a className="site-text-link" href={href("/about")}>
                        {tr("Mission, values and team")}
                        <ArrowRight size={16} aria-hidden="true" />
                    </a>
                </div>
            </section>
            <section className="site-band programs-band">
                <div className="site-container site-section">
                    <SectionHead
                        title={tr("Our programmes")}
                        link={href("/programs")}
                        label={tr("All programmes")}
                    />
                    <ol className="program-list">
                        {programs.map((program, index) => (
                            <li key={program.id} {...reveal(index)}>
                                <a href={href(contentUrl(program))}>
                                    <figure
                                        className="program-photo"
                                        {...reveal(index, "image")}
                                    >
                                        <Pic
                                            loading="lazy"
                                            src={
                                                cover(program) ||
                                                "/images/club/club-logo.webp"
                                            }
                                            alt=""
                                        />
                                    </figure>
                                    <span className="program-number">
                                        {String(index + 1).padStart(2, "0")}
                                    </span>
                                    <h3>{text(program).title}</h3>
                                    <p>{text(program).summary}</p>
                                </a>
                            </li>
                        ))}
                    </ol>
                </div>
                <ProgramShowcase programs={programs} />
            </section>
            <section className="site-container site-section">
                <SectionHead
                    title={tr("Upcoming events")}
                    link={href("/activities")}
                    label={tr("Full agenda")}
                />
                {upcoming.length ? (
                    <Agenda records={upcoming.slice(0, 4)} />
                ) : (
                    <p className="site-empty">
                        {tr(
                            "No event has been announced yet. New dates are published here and in the member space.",
                        )}
                    </p>
                )}
            </section>
            {highlights.length > 0 && (
                <section className="site-container site-section home-highlights">
                    <SectionHead title={tr("What the club has done")} />
                    <Highlights />
                </section>
            )}
            {albumPhotos.length > 0 && (
                <section className="site-band">
                    <div className="site-container site-section">
                        <SectionHead
                            title={tr("Life at the club")}
                            link={href("/albums")}
                            label={tr("See the albums")}
                        />
                        <PhotoSlideshow photos={albumPhotos.slice(0, 12)} />
                    </div>
                </section>
            )}
            {list("news").length > 0 && (
                <section className="site-container site-section">
                    <SectionHead
                        title={tr("Club news")}
                        link={href("/news")}
                        label={tr("All news")}
                    />
                    <Cards records={list("news").slice(0, 3)} />
                </section>
            )}
            <Join />
        </>
    );
}

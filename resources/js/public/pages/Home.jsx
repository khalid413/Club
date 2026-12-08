import React from "react";
import Pic from "../components/Pic";
import { ArrowRight } from "lucide-react";
import { useSite } from "../context";
import { contentUrl } from "../../siteWords";
import { clubName, reveal } from "../lib";
import SectionHead from "../components/SectionHead";
import HeroBackground from "../components/HeroBackground";
import HighlightsTimeline from "../components/HighlightsTimeline";
import Agenda from "../components/Agenda";
import Cards from "../components/Cards";
import Join from "../components/Join";
import Ticker from "../components/Ticker";
import SplitHeading from "../components/SplitHeading";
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
        profile,
        locale,
        joinLink,
        joinLabel,
        highlights,
        isUpcoming,
    } = useSite();
    const home = page("home");
    const programs = list("program").slice(0, 4);
    const upcoming = list("activity").filter(isUpcoming);
    const albumPhotos = list("album").flatMap((a) =>
        a.photos.map((p) => ({ ...p, album: a })),
    );
    return (
        <>
            <section className="site-hero">
                <HeroBackground
                    hero={profile.hero}
                    mobile={profile.hero_mobile}
                    fallback={cover(home)}
                />
                <div className="site-container hero-content">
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
                </div>
            </section>
            <Ticker
                label={clubName}
                items={[
                    ...list("program").map((program) => text(program).title),
                    ...upcoming.slice(0, 3).map((event) => text(event).title),
                    city,
                ]}
            />
            <section className="site-container site-section hm-programs">
                <SectionHead
                    title={tr("Our programmes")}
                    link={href("/programs")}
                    label={tr("All programmes")}
                />
                <ol className="hm-bento">
                    {programs.map((program, index) => (
                        <li key={program.id} {...reveal(index)}>
                            <a href={href(contentUrl(program))}>
                                <Pic
                                    loading="lazy"
                                    sizes="(max-width: 700px) 100vw, 640px"
                                    src={
                                        cover(program) ||
                                        "/images/club/club-logo.webp"
                                    }
                                    alt=""
                                />
                                <span className="hm-bento-number">
                                    {String(index + 1).padStart(2, "0")}
                                </span>
                                <span className="hm-bento-copy">
                                    <h3>{text(program).title}</h3>
                                    <p>{text(program).summary}</p>
                                    <span className="hm-bento-more">
                                        {tr("Discover the programme")}
                                        <ArrowRight
                                            size={16}
                                            aria-hidden="true"
                                        />
                                    </span>
                                </span>
                            </a>
                        </li>
                    ))}
                </ol>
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
                    <HighlightsTimeline />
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

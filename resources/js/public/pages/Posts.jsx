import React, { useState } from "react";
import Pic from "../components/Pic";
import { ArrowRight, Search } from "lucide-react";
import { socialLinks } from "../../SocialLinks";
import { contentUrl } from "../../siteWords";
import { useSite } from "../context";
import {
    clubName,
    emptyMessages,
    intros,
    listingKinds,
    reveal,
    routes,
} from "../lib";
import SplitHeading from "../components/SplitHeading";
import Cards from "../components/Cards";
import Join from "../components/Join";

/** Searching is only worth showing once there are enough articles. */
const SEARCH_FROM = 5;

/** Estimated minutes to read a text (200 words a minute). */
export const readingMinutes = (body = "") =>
    Math.max(1, Math.ceil(body.split(/\s+/).filter(Boolean).length / 200));

/**
 * Listing of news: a navy hero with the latest article, then
 * the other articles as cards. With no article yet, the hero points to the
 * club's social networks instead.
 */
export default function Posts() {
    const { tr, href, text, cover, list, section, profile } = useSite();
    const posts = list(listingKinds[section]);
    const [latest, ...older] = posts;
    const [query, setQuery] = useState("");
    const needle = query.trim().toLowerCase();
    const shown = older.filter(
        (post) =>
            !needle ||
            `${text(post).title} ${text(post).summary}`
                .toLowerCase()
                .includes(needle),
    );
    const networks = socialLinks(profile.socials);
    return (
        <>
            <section className="page-hero posts-hero">
                <div className="site-container page-hero-inner">
                    <p className="site-crumbs" {...reveal(0)}>
                        <a href={href("/")}>{clubName}</a>
                        <span aria-hidden="true">/</span>
                        <span>
                            {tr(routes.find((r) => r[0] === section)[1])}
                        </span>
                    </p>
                    <SplitHeading as="h1">
                        {tr(intros[section][0])}
                    </SplitHeading>
                    <p className="site-lead" {...reveal(1)}>
                        {tr(intros[section][1])}
                    </p>
                </div>
                <div className="site-container">
                    {latest ? (
                        <a
                            className="post-feature"
                            href={href(contentUrl(latest))}
                            {...reveal(2)}
                        >
                            <span className="post-feature-media">
                                <Pic
                                    src={
                                        cover(latest) ||
                                        "/images/club/club-logo.webp"
                                    }
                                    alt=""
                                    className={cover(latest) ? "" : "is-logo"}
                                />
                            </span>
                            <span className="post-feature-copy">
                                <span className="post-feature-label">
                                    {tr("Latest")}
                                </span>
                                <strong>{text(latest).title}</strong>
                                <span>{text(latest).summary}</span>
                                <span className="post-feature-link">
                                    {readingMinutes(text(latest).body)}{" "}
                                    {tr("min read")}
                                    <ArrowRight size={18} aria-hidden="true" />
                                </span>
                            </span>
                        </a>
                    ) : (
                        <div className="posts-empty" {...reveal(2)}>
                            <p>{tr(emptyMessages[section])}</p>
                            {networks.length > 0 && (
                                <div className="posts-empty-links">
                                    <span>{tr("Follow the club")}</span>
                                    {networks.map((network) => (
                                        <a
                                            key={network.key}
                                            href={network.href}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            {network.name}
                                        </a>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </section>
            {older.length > 0 && (
                <section className="site-container posts-grid-section">
                    <h2 className="visually-hidden">
                        {tr(intros[section][0])}
                    </h2>
                    {posts.length >= SEARCH_FROM && (
                        <label className="posts-search" {...reveal()}>
                            <Search size={18} aria-hidden="true" />
                            <input
                                type="search"
                                value={query}
                                onChange={(event) =>
                                    setQuery(event.target.value)
                                }
                                placeholder={tr("Search")}
                                aria-label={tr("Search")}
                            />
                        </label>
                    )}
                    {shown.length ? (
                        <Cards records={shown} />
                    ) : (
                        <p className="site-empty">{tr("No result")}</p>
                    )}
                </section>
            )}
            <Join />
        </>
    );
}

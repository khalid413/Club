import React, { useState } from "react";
import Pic from "../components/Pic";
import {
    ArrowLeft,
    ArrowRight,
    Check,
    Clock3,
    Link2,
    MapPin,
    MessageCircle,
} from "lucide-react";
import { contentUrl } from "../../siteWords";
import { useSite } from "../context";
import { clubName, listingKinds, reveal, routes } from "../lib";
import { readingMinutes } from "./Posts";
import SplitHeading from "../components/SplitHeading";
import SectionHead from "../components/SectionHead";
import Cards from "../components/Cards";
import Lightbox from "../components/Lightbox";
import Join from "../components/Join";
import Comments from "../components/Comments";

/** One news article: navy hero, readable text, sharing and more articles. */
export default function PostDetail({ record }) {
    const { tr, href, text, cover, locale, list, section, displayDate } =
        useSite();
    const [photo, setPhoto] = useState(null);
    const [copied, setCopied] = useState(false);
    const posts = list(listingKinds[section]);
    const index = posts.findIndex((post) => post.id === record.id);
    const previous = index > 0 ? posts[index - 1] : null;
    const next =
        index >= 0 && index < posts.length - 1 ? posts[index + 1] : null;
    const others = posts.filter((post) => post.id !== record.id).slice(0, 3);
    const paragraphs = (text(record).body || "").split("\n\n").filter(Boolean);
    const title = text(record).title;
    const pageUrl = location.origin + location.pathname;
    const sectionLabel = tr(routes.find((r) => r[0] === section)?.[1]);

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(pageUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch {
            /* Clipboard is unavailable (insecure context): the WhatsApp link still works. */
        }
    };

    return (
        <>
            <section className="page-hero post-hero">
                <div
                    className={
                        "site-container post-hero-grid" +
                        (cover(record) ? " has-cover" : "")
                    }
                >
                    <div className="page-hero-inner">
                        <p className="site-crumbs" {...reveal(0)}>
                            <a href={href("/")}>{clubName}</a>
                            <span aria-hidden="true">/</span>
                            <a href={href("/" + section)}>{sectionLabel}</a>
                        </p>
                        <SplitHeading as="h1">{title}</SplitHeading>
                        <p className="site-lead" {...reveal(1)}>
                            {text(record).summary}
                        </p>
                        <p className="post-meta" {...reveal(2)}>
                            {record.starts_at && (
                                <span>{displayDate(record.starts_at)}</span>
                            )}
                            {record.location && (
                                <span>
                                    <MapPin size={16} aria-hidden="true" />
                                    {record.location}
                                </span>
                            )}
                            <span>
                                <Clock3 size={16} aria-hidden="true" />
                                {readingMinutes(text(record).body)}{" "}
                                {tr("min read")}
                            </span>
                            {section === "news" && (
                                <a href="#comments">
                                    <MessageCircle
                                        size={16}
                                        aria-hidden="true"
                                    />
                                    {tr("Comments")}
                                    {record.comments_count > 0 &&
                                        ` (${record.comments_count})`}
                                </a>
                            )}
                        </p>
                    </div>
                    {cover(record) && (
                        <figure
                            className="post-hero-media"
                            {...reveal(1, "image")}
                        >
                            <Pic sizes="100vw"
                                src={cover(record)}
                                alt={title}
                                fetchPriority="high"
                            />
                        </figure>
                    )}
                </div>
            </section>
            <article className="site-container post-body">
                <div className="post-prose" {...reveal()}>
                    {paragraphs.map((part, i) => (
                        <p key={i}>{part}</p>
                    ))}
                </div>
                <div className="share-row post-share" {...reveal()}>
                    <span>{tr("Share")}</span>
                    <a
                        href={`https://wa.me/?text=${encodeURIComponent(`${title} ${pageUrl}`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={tr("Share on WhatsApp")}
                    >
                        <MessageCircle size={18} aria-hidden="true" />
                    </a>
                    <button
                        type="button"
                        onClick={copyLink}
                        aria-label={tr(
                            copied ? "Link copied" : "Copy the link",
                        )}
                    >
                        {copied ? (
                            <Check size={18} aria-hidden="true" />
                        ) : (
                            <Link2 size={18} aria-hidden="true" />
                        )}
                    </button>
                </div>
            </article>
            {section === "news" && <Comments slug={record.slug} />}
            {record.photos.length > 0 && (
                <section className="site-container album-photos">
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
            {(previous || next) && (
                <nav
                    className="site-container post-pager"
                    aria-label={sectionLabel}
                >
                    {previous ? (
                        <a href={href(contentUrl(previous))} rel="prev">
                            <ArrowLeft size={18} aria-hidden="true" />
                            <span>
                                <small>{tr("Previous article")}</small>
                                {text(previous).title}
                            </span>
                        </a>
                    ) : (
                        <span />
                    )}
                    {next && (
                        <a
                            href={href(contentUrl(next))}
                            rel="next"
                            className="is-next"
                        >
                            <span>
                                <small>{tr("Next article")}</small>
                                {text(next).title}
                            </span>
                            <ArrowRight size={18} aria-hidden="true" />
                        </a>
                    )}
                </nav>
            )}
            {others.length > 0 && (
                <section className="site-band">
                    <div className="site-container site-section">
                        <SectionHead
                            title={sectionLabel}
                            link={href("/" + section)}
                            label={tr("All news")}
                        />
                        <Cards records={others} />
                    </div>
                </section>
            )}
            <Join />
        </>
    );
}

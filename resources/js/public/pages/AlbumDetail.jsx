import React, { useState } from "react";
import Pic from "../components/Pic";
import { ArrowDown } from "lucide-react";
import { useSite } from "../context";
import { clubName, reveal } from "../lib";
import SplitHeading from "../components/SplitHeading";
import SectionHead from "../components/SectionHead";
import AlbumCard from "../components/AlbumCard";
import Lightbox from "../components/Lightbox";
import Join from "../components/Join";

/** One album: a full-screen cover hero, a masonry of photos and a lightbox. */
export default function AlbumDetail({ record }) {
    const { tr, href, text, cover, locale, list } = useSite();
    const [photo, setPhoto] = useState(null);
    const others = list("album").filter((album) => album.id !== record.id);
    const body = (text(record).body || "").split("\n\n").filter(Boolean);
    return (
        <>
            <section className="about-hero album-hero">
                <div className="about-hero-media" aria-hidden="true">
                    <div className="parallax-layer" data-parallax="top">
                        <Pic sizes="100vw"
                            src={cover(record) || "/images/club/club-logo.webp"}
                            alt=""
                            fetchPriority="high"
                        />
                    </div>
                </div>
                <div className="site-container about-hero-inner">
                    <p className="site-crumbs" {...reveal(0)}>
                        <a href={href("/")}>{clubName}</a>
                        <span aria-hidden="true">/</span>
                        <a href={href("/albums")}>{tr("Albums")}</a>
                    </p>
                    <SplitHeading as="h1">{text(record).title}</SplitHeading>
                    <p className="site-lead" {...reveal(1)}>
                        {text(record).summary}
                    </p>
                    <div className="site-hero-actions" {...reveal(2)}>
                        <a className="site-button white" href="#photos">
                            {record.photos.length} {tr("photos")}
                            <ArrowDown size={18} aria-hidden="true" />
                        </a>
                    </div>
                </div>
            </section>
            <section id="photos" className="site-container album-photos">
                {body.length > 0 && (
                    <div className="album-intro" {...reveal()}>
                        {body.map((part, index) => (
                            <p key={index}>{part}</p>
                        ))}
                    </div>
                )}
                <div className="site-gallery">
                    {record.photos.map((p, i) => (
                        <button
                            key={p.id}
                            onClick={() => setPhoto(i)}
                            aria-label={p.captions[locale]}
                            {...reveal(i % 3, "image")}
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
            {others.length > 0 && (
                <section className="site-band">
                    <div className="site-container site-section">
                        <SectionHead
                            title={tr("Photo albums")}
                            link={href("/albums")}
                            label={tr("See the albums")}
                        />
                        <div className="album-grid">
                            {others.slice(0, 2).map((album, index) => (
                                <AlbumCard
                                    key={album.id}
                                    album={album}
                                    index={index}
                                />
                            ))}
                        </div>
                    </div>
                </section>
            )}
            <Join />
        </>
    );
}

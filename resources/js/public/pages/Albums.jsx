import React from "react";
import Pic from "../components/Pic";
import { useSite } from "../context";
import { clubName, emptyMessages, intros, reveal } from "../lib";
import SplitHeading from "../components/SplitHeading";
import AlbumCard from "../components/AlbumCard";
import Join from "../components/Join";

/**
 * Albums listing: a navy hero with a collage of club photos, then one large
 * card per album.
 */
export default function Albums() {
    const { tr, href, list } = useSite();
    const albums = list("album");
    const collage = albums.flatMap((album) => album.photos).slice(0, 4);
    const photoCount = albums.reduce(
        (total, album) => total + album.photos.length,
        0,
    );
    return (
        <>
            <section className="page-hero albums-hero">
                <div className="site-container albums-hero-grid">
                    <div className="page-hero-inner">
                        <p className="site-crumbs" {...reveal(0)}>
                            <a href={href("/")}>{clubName}</a>
                            <span aria-hidden="true">/</span>
                            <span>{tr("Albums")}</span>
                        </p>
                        <SplitHeading as="h1">
                            {tr(intros.albums[0])}
                        </SplitHeading>
                        <p className="site-lead" {...reveal(1)}>
                            {tr(intros.albums[1])}
                        </p>
                        {albums.length > 0 && (
                            <p className="albums-count" {...reveal(2)}>
                                <strong>{albums.length}</strong> {tr("Albums")}
                                <span aria-hidden="true">·</span>
                                <strong>{photoCount}</strong> {tr("photos")}
                            </p>
                        )}
                    </div>
                    {collage.length > 1 && (
                        <div className="albums-collage" aria-hidden="true">
                            {collage.map((photo, index) => (
                                <figure key={photo.id} {...reveal(index)}>
                                    <Pic
                                        src={photo.url}
                                        alt=""
                                        loading={index < 2 ? "eager" : "lazy"}
                                    />
                                </figure>
                            ))}
                        </div>
                    )}
                </div>
            </section>
            <section className="site-container album-grid-section">
                {albums.length ? (
                    <div className="album-grid">
                        {albums.map((album, index) => (
                            <AlbumCard
                                key={album.id}
                                album={album}
                                index={index}
                                featured={index === 0}
                            />
                        ))}
                    </div>
                ) : (
                    <p className="site-empty">{tr(emptyMessages.albums)}</p>
                )}
            </section>
            <Join />
        </>
    );
}

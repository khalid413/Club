import React from "react";
import Pic from "./Pic";
import { ArrowUpRight } from "lucide-react";
import { useSite } from "../context";
import { contentUrl } from "../../siteWords";
import { reveal } from "../lib";

/** An album as a large photo card with its title and number of photos. */
export default function AlbumCard({ album, featured = false, index = 0 }) {
    const { href, tr, text, cover } = useSite();
    return (
        <a
            className={"album-card" + (featured ? " is-featured" : "")}
            href={href(contentUrl(album))}
            {...reveal(index % 2, "image")}
        >
            <Pic
                src={cover(album) || "/images/club/club-logo.webp"}
                alt=""
                loading="lazy"
            />
            <span className="album-card-copy">
                <strong>{text(album).title}</strong>
                <span>
                    {album.photos.length} {tr("photos")}
                </span>
            </span>
            <ArrowUpRight
                className="album-card-arrow"
                size={26}
                aria-hidden="true"
            />
        </a>
    );
}

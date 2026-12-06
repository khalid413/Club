import Availability from "./Availability";
import React from "react";
import Pic from "./Pic";
import { useSite } from "../context";
import { contentUrl } from "../../siteWords";
import { reveal } from "../lib";

/** Grid of content cards (programmes, activities, albums, news). */
export default function Cards({ records }) {
    const { href, tr, text, cover, formatDate, displayDate } = useSite();
    return (
        <div className="site-cards">
            {records.map((item, index) => (
                <article
                    className="site-card"
                    key={item.id}
                    {...reveal(index % 3)}
                >
                    <a
                        href={href(contentUrl(item))}
                        className="site-card-image"
                        tabIndex={-1}
                        aria-hidden="true"
                    >
                        {cover(item) ? (
                            <Pic loading="lazy" src={cover(item)} alt="" />
                        ) : (
                            <span className="site-image-placeholder">
                                {item.starts_at ? (
                                    <>
                                        <strong>
                                            {formatDate(item.starts_at, {
                                                day: "numeric",
                                            })}
                                        </strong>
                                        {formatDate(item.starts_at, {
                                            month: "long",
                                        })}
                                    </>
                                ) : item.kind === "activity" ? (
                                    <strong className="is-soon">
                                        {tr("Soon")}
                                    </strong>
                                ) : (
                                    <img
                                        src="/images/club/club-logo.webp"
                                        alt=""
                                    />
                                )}
                            </span>
                        )}
                    </a>
                    <div className="site-card-copy">
                        {(item.starts_at || item.kind === "activity") && (
                            <p className="site-meta">
                                {item.starts_at
                                    ? displayDate(item.starts_at)
                                    : tr("Date coming soon")}
                                {item.location && ` · ${item.location}`}
                            </p>
                        )}
                        <h3>
                            <a href={href(contentUrl(item))}>
                                {text(item).title}
                            </a>
                        </h3>
                        <Availability item={item} />
                        <p>{text(item).summary}</p>
                    </div>
                </article>
            ))}
        </div>
    );
}

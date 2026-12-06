import React from "react";
import { ArrowRight } from "lucide-react";
import { useSite } from "../context";
import { contentUrl } from "../../siteWords";
import { reveal } from "../lib";
import Availability from "./Availability";

/** Dated list of activities. */
export default function Agenda({ records }) {
    const { href, tr, text, formatDate, displayTime } = useSite();
    return (
        <ol className="agenda-list">
            {records.map((item, index) => (
                <li key={item.id} {...reveal(index)}>
                    <a className="agenda-row" href={href(contentUrl(item))}>
                        {item.starts_at ? (
                            <time
                                className="agenda-date"
                                dateTime={item.starts_at}
                            >
                                <strong>
                                    {formatDate(item.starts_at, {
                                        day: "numeric",
                                    })}
                                </strong>
                                <span>
                                    {formatDate(item.starts_at, {
                                        month: "short",
                                    })}
                                </span>
                            </time>
                        ) : (
                            <span className="agenda-date is-soon">
                                {tr("Soon")}
                            </span>
                        )}
                        <span className="agenda-copy">
                            <span className="agenda-meta">
                                {item.starts_at
                                    ? `${formatDate(item.starts_at, { weekday: "long" })} · ${displayTime(item.starts_at)}`
                                    : tr("Date coming soon")}
                                {item.location && ` · ${item.location}`}
                            </span>
                            <strong>{text(item).title}</strong>
                            <Availability item={item} />
                            {text(item).summary && (
                                <span className="agenda-summary">
                                    {text(item).summary}
                                </span>
                            )}
                        </span>
                        <ArrowRight
                            className="agenda-arrow"
                            size={20}
                            aria-hidden="true"
                        />
                    </a>
                </li>
            ))}
        </ol>
    );
}

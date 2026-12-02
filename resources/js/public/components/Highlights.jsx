import React from "react";
import { useSite } from "../context";
import { reveal } from "../lib";

/** Timeline of what the club has done, edited in the club profile. */
export default function Highlights() {
    const { highlights, locale, formatDate } = useSite();
    return (
        <ol className="highlight-list">
            {highlights.map((item, index) => (
                <li key={index} {...reveal(index)}>
                    <p className="highlight-date">
                        {item.date
                            ? formatDate(item.date, {
                                  month: "long",
                                  year: "numeric",
                              })
                            : String(index + 1).padStart(2, "0")}
                    </p>
                    <h3>{item.title[locale] || item.title.fr}</h3>
                    {(item.summary?.[locale] || item.summary?.fr) && (
                        <p>{item.summary[locale] || item.summary.fr}</p>
                    )}
                </li>
            ))}
        </ol>
    );
}

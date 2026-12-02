import React from "react";
import { useSite } from "../context";
import { reveal } from "../lib";
import CountUp from "./CountUp";

/** The club's key figures: city, founding year, members and programmes. */
export default function Facts({ className = "" }) {
    const { tr, city, profile, list, groupedNumber } = useSite();
    const facts = [
        city && { label: tr("Based in"), value: city },
        profile.founded_year && {
            label: tr("Founded in"),
            value: (
                <CountUp
                    key={"year-" + profile.founded_year}
                    value={Number(profile.founded_year)}
                />
            ),
        },
        profile.members_count && {
            label: tr("Members"),
            value: (
                <CountUp
                    key={"members-" + profile.members_count}
                    value={Number(profile.members_count)}
                    format={groupedNumber}
                />
            ),
        },
        {
            label: tr("Programmes"),
            value: <CountUp value={list("program").length} />,
        },
    ].filter(Boolean);
    return (
        <dl className={"club-facts " + className}>
            {facts.map((fact, index) => (
                <div key={fact.label} {...reveal(index)}>
                    <dt>{fact.label}</dt>
                    <dd>{fact.value}</dd>
                </div>
            ))}
        </dl>
    );
}

import React from "react";
import { Users } from "lucide-react";
import { useSite } from "../context";

/** Places left for an upcoming bookable event, shown in lists; nothing for open or past events. */
export default function Availability({ item }) {
    const { tr } = useSite();
    const started = item.starts_at && new Date(item.starts_at) < new Date();
    if (!item.event_id || started || !item.capacity) return null;
    const full = item.places_left === 0;
    return (
        <span
            className={
                "availability" +
                (full ? " is-full" : item.places_left <= 5 ? " is-low" : "")
            }
        >
            <Users size={14} aria-hidden="true" />
            {full
                ? tr("Fully booked")
                : item.places_left + " " + tr("places left")}
        </span>
    );
}

import React, { useEffect, useState } from "react";
import { useSite } from "../context";

const SECOND = 1000;

/**
 * Live countdown to a date: days, hours, minutes and seconds.
 * It is exposed as a timer so screen readers do not announce every tick.
 */
export default function Countdown({ to }) {
    const { tr, toDate } = useSite();
    const target = toDate(to).getTime();
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), SECOND);
        return () => clearInterval(timer);
    }, []);
    const left = Math.max(0, target - now);
    const parts = [
        ["Days", Math.floor(left / (24 * 3600 * SECOND))],
        ["Hours", Math.floor(left / (3600 * SECOND)) % 24],
        ["Minutes", Math.floor(left / (60 * SECOND)) % 60],
        ["Seconds", Math.floor(left / SECOND) % 60],
    ];
    return (
        <div className="countdown" role="timer">
            {parts.map(([label, value]) => (
                <div key={label}>
                    <strong>{String(value).padStart(2, "0")}</strong>
                    <span>{tr(label)}</span>
                </div>
            ))}
        </div>
    );
}

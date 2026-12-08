import React, { useEffect, useRef, useState } from "react";
import Pic from "./Pic";

/** Visitors who ask for less motion or less data get a still picture instead of the video. */
const prefersStill = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    Boolean(navigator.connection?.saveData);

/**
 * The picture or looping video behind the home page title. The poster (the club photo)
 * shows until the video can play, and stays when the video is not allowed to.
 *
 * @param {{ hero: { type: "video" | "image", url: string } | null, fallback: string }} props
 */
export default function HeroBackground({ hero, mobile, fallback }) {
    const video = useRef(null);
    const [ready, setReady] = useState(false);
    const [still, setStill] = useState(false);
    const [phone, setPhone] = useState(
        () => window.matchMedia("(max-width: 900px)").matches,
    );
    useEffect(() => setStill(prefersStill()), []);
    useEffect(() => {
        const query = window.matchMedia("(max-width: 900px)");
        const update = () => setPhone(query.matches);
        query.addEventListener("change", update);
        return () => query.removeEventListener("change", update);
    }, []);
    const shown = phone && mobile ? mobile : hero;
    useEffect(() => {
        setReady(false);
        const element = video.current;
        if (element && element.readyState >= 3) setReady(true);
    }, [shown?.url]);

    const playsVideo = shown?.type === "video" && !still;
    const picture = shown?.type === "image" ? shown.url : fallback;
    return (
        <div className="hero-media" aria-hidden="true">
            <Pic
                sizes="100vw"
                src={picture}
                alt=""
                fetchPriority="high"
                loading="eager"
            />
            {playsVideo && (
                <video
                    key={shown.url}
                    ref={video}
                    className={ready ? "is-ready" : ""}
                    src={shown.url}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="auto"
                    tabIndex={-1}
                    onCanPlay={() => setReady(true)}
                />
            )}
        </div>
    );
}

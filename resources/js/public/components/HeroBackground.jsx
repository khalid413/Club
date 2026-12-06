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
export default function HeroBackground({ hero, fallback }) {
    const video = useRef(null);
    const [ready, setReady] = useState(false);
    const [still, setStill] = useState(false);
    useEffect(() => setStill(prefersStill()), []);
    useEffect(() => {
        setReady(false);
        const element = video.current;
        if (element && element.readyState >= 3) setReady(true);
    }, [hero?.url]);

    const playsVideo = hero?.type === "video" && !still;
    const picture = hero?.type === "image" ? hero.url : fallback;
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
                    key={hero.url}
                    ref={video}
                    className={ready ? "is-ready" : ""}
                    src={hero.url}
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

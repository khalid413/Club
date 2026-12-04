import React from "react";

/** The club's own photos come in a small 480 px copy; logos and uploaded photos do not. */
const hasSmallCopy = /^\/images\/club\/(?!club-logo)[^/]+\.webp$/;

/**
 * An image that lets the browser pick the smaller copy of a club photo when its slot is
 * small. `sizes` says how wide the slot is; the default suits a card.
 */
export default function Pic({
    src,
    sizes = "(max-width: 700px) 100vw, 480px",
    ...props
}) {
    const small = typeof src === "string" && hasSmallCopy.test(src);
    return (
        <img
            src={src}
            srcSet={
                small
                    ? `${encodeURI(src.replace(/\.webp$/, "-480.webp"))} 480w, ${encodeURI(src)} 800w`
                    : undefined
            }
            sizes={small ? sizes : undefined}
            decoding="async"
            {...props}
        />
    );
}

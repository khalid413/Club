import React from "react";

/**
 * A heading whose words slide up one after another (see `useSiteMotion`).
 * It splits by word only, never by letter, so Arabic letters stay joined.
 * The text stays a single readable heading for screen readers.
 *
 * @param {{ as?: string, children: string }} props
 */
export default function SplitHeading({
    as: Tag = "h2",
    children,
    ...attributes
}) {
    const words = String(children).split(/\s+/).filter(Boolean);
    return (
        <Tag data-split {...attributes}>
            {words.map((word, index) => (
                <React.Fragment key={index}>
                    <span className="split-word">
                        <span className="split-inner">{word}</span>
                    </span>
                    {index < words.length - 1 && " "}
                </React.Fragment>
            ))}
        </Tag>
    );
}

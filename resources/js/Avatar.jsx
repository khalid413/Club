import React from "react";

const initials = (name = "") =>
    name
        .split(" ")
        .map((part) => part[0])
        .slice(0, 2)
        .join("");

/** A member's photo, or their initials when they have none. */
export default function Avatar({ user, large = false, className = "" }) {
    const classes = ["avatar", large ? "large" : "", className]
        .join(" ")
        .trim();
    return user.photo ? (
        <img
            className={classes}
            src={"/storage/" + user.photo}
            alt={user.name}
        />
    ) : (
        <span className={classes} aria-hidden="true">
            {initials(user.name)}
        </span>
    );
}

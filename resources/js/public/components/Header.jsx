import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, UserRound } from "lucide-react";
import { LanguageSwitcher } from "../../i18n";
import { SocialBar } from "../../SocialLinks";
import { useMenuMotion } from "../../motion";
import { useSite } from "../context";
import { clubName } from "../lib";

/** The links of the header, on every screen size. */
const mainLinks = [
    ["/", "Home"],
    ["/programs", "Programs"],
    ["/activities", "Events"],
    ["/albums", "Albums"],
    ["/about", "About"],
    ["/contact", "Contact"],
    ["/news", "News"],
];

/**
 * Site header: it slides away while scrolling down and returns when scrolling
 * up, and opens a full-screen animated menu on phones.
 */
export default function Header() {
    const { tr, href, path, section, data, joinLink, joinLabel, profile } =
        useSite();
    const header = useRef(null),
        navigation = useRef(null),
        menuButton = useRef(null);

    const [headerHidden, setHeaderHidden] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const [menu, setMenu] = useState(false);
    const [joinSeen, setJoinSeen] = useState(false);

    /* The floating join button gives way to the page's own "How to join" block. */
    useEffect(() => {
        const block = document.querySelector(".site-join");
        if (!block || !("IntersectionObserver" in window)) {
            setJoinSeen(false);
            return;
        }
        const watcher = new IntersectionObserver(([entry]) =>
            setJoinSeen(entry.isIntersecting),
        );
        watcher.observe(block);
        return () => watcher.disconnect();
    }, [path, scrolled]);

    useEffect(() => {
        let last = window.scrollY,
            frame = null;
        const scroll = () => {
            if (frame !== null) return;
            frame = requestAnimationFrame(() => {
                const current = Math.max(0, window.scrollY);
                setScrolled(current > 8);
                if (
                    menu ||
                    header.current?.contains(document.activeElement) ||
                    current < 80
                ) {
                    setHeaderHidden(false);
                    last = current;
                } else if (Math.abs(current - last) > 8) {
                    setHeaderHidden(current > last);
                    last = current;
                }
                frame = null;
            });
        };
        if (menu) setHeaderHidden(false);
        window.addEventListener("scroll", scroll, { passive: true });
        return () => {
            window.removeEventListener("scroll", scroll);
            if (frame !== null) cancelAnimationFrame(frame);
        };
    }, [menu]);

    useEffect(() => {
        const key = (e) => {
            if (e.key === "Escape") {
                setMenu(false);
                if (header.current?.contains(document.activeElement))
                    menuButton.current?.focus();
            }
        };
        window.addEventListener("keydown", key);
        return () => window.removeEventListener("keydown", key);
    }, []);

    /** Going to another page closes the menu (the page itself is not reloaded). */
    useEffect(() => {
        setMenu(false);
    }, [path, scrolled]);

    useMenuMotion(menu, { nav: navigation, toggle: menuButton });

    const isActive = (target) =>
        target === "/" ? !section : section === target.slice(1);

    return (
        <>
            <header
                ref={header}
                className={`site-header${headerHidden && !menu ? " is-scroll-hidden" : ""}${scrolled ? " is-scrolled" : ""}`}
                onFocusCapture={() => setHeaderHidden(false)}
            >
                <a
                    className="site-brand"
                    href={href("/")}
                    aria-label={clubName}
                >
                    <img
                        src="/images/club/club-logo.webp"
                        alt=""
                        width="56"
                        height="56"
                    />
                    <span>
                        Club Élite<span>des Jeunes</span>
                    </span>
                </a>
                <button
                    className="site-menu-toggle"
                    ref={menuButton}
                    aria-label={tr(menu ? "Close" : "Menu")}
                    aria-expanded={menu}
                    aria-controls="site-navigation"
                    onClick={() => {
                        setHeaderHidden(false);
                        setMenu(!menu);
                    }}
                >
                    <svg
                        viewBox="0 0 24 24"
                        width="24"
                        height="24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        aria-hidden="true"
                    >
                        <line x1="4" y1="6" x2="20" y2="6" />
                        <line x1="4" y1="12" x2="20" y2="12" />
                        <line x1="4" y1="18" x2="20" y2="18" />
                    </svg>
                </button>
                <nav
                    id="site-navigation"
                    ref={navigation}
                    aria-label={tr("Menu")}
                >
                    {mainLinks.map(([target, label]) => (
                        <a
                            className="site-desktop-link"
                            key={target}
                            href={href(target)}
                            aria-current={isActive(target) ? "page" : undefined}
                        >
                            {tr(label)}
                        </a>
                    ))}
                    <div className="mobile-menu-primary">
                        {mainLinks.map(([target, label]) => (
                            <a
                                key={target}
                                href={href(target)}
                                aria-current={
                                    isActive(target) ? "page" : undefined
                                }
                            >
                                {tr(label)}
                                <ArrowRight size={18} aria-hidden="true" />
                            </a>
                        ))}
                    </div>
                    <div className="mobile-menu-account">
                        <a className="site-button" href={joinLink}>
                            {joinLabel}
                        </a>
                        {!data.has_space && (
                            <a className="mobile-sign-in" href={href("/space")}>
                                {tr("Sign in")}
                            </a>
                        )}
                    </div>
                </nav>
                <div className="site-header-actions">
                    {data.has_space && (
                        <a
                            className="mobile-header-account is-member"
                            href={joinLink}
                            aria-label={joinLabel}
                        >
                            <UserRound size={21} />
                        </a>
                    )}
                    <LanguageSwitcher />
                    {!data.has_space && (
                        <a className="site-login" href={href("/space")}>
                            {tr("Sign in")}
                        </a>
                    )}
                    <a
                        className="site-button compact site-desktop-account"
                        href={joinLink}
                    >
                        {joinLabel}
                    </a>
                </div>
            </header>
            <div
                className="mobile-menu-backdrop"
                onClick={() => setMenu(false)}
                aria-hidden="true"
            />
            <a
                className={
                    "floating-join" +
                    (scrolled && !joinSeen && !menu ? " is-visible" : "")
                }
                href={joinLink}
                tabIndex={scrolled && !joinSeen && !menu ? 0 : -1}
            >
                {joinLabel}
                <ArrowRight size={16} aria-hidden="true" />
            </a>
            <SocialBar
                socials={profile.socials}
                tr={tr}
                className={scrolled ? "" : "is-at-top"}
            />
        </>
    );
}

import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
    UserRound,
    CalendarDays,
    Clock3,
    ArrowRight,
    Menu,
    X,
    ChevronLeft,
    ChevronRight,
    Heart,
    Sparkles,
    Users,
    Lightbulb,
    Mail,
    Phone,
    MapPin,
} from "lucide-react";
import { useLocale, setLanguage, LanguageSwitcher } from "./i18n";
import { siteText, contentUrl } from "./siteWords";
import "../css/public.css";
import TeamCarousel from "./TeamCarousel";
import fixedContents from "./siteContent.json";

const requestedLanguage = new URLSearchParams(location.search).get("lang");
if (["fr", "ar", "en"].includes(requestedLanguage))
    setLanguage(requestedLanguage);
const routes = [
    ["", "Home"],
    ["about", "About"],
    ["programs", "Programs"],
    ["activities", "Activities"],
    ["albums", "Albums"],
    ["news", "News"],
    ["achievements", "Achievements"],
    ["contact", "Contact"],
];
function Reveal({ children, className = "", as: Tag = "div" }) {
    return (
        <Tag data-reveal className={className}>
            {children}
        </Tag>
    );
}
function Lightbox({ photos, index, setIndex, close, locale, tr }) {
    const ref = useRef();
    useEffect(() => {
        const prior = document.activeElement;
        const overflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        ref.current.focus();
        const key = (e) => {
            if (e.key === "Escape") close();
            if (e.key === "ArrowRight")
                setIndex((i) => (i + 1) % photos.length);
            if (e.key === "ArrowLeft")
                setIndex((i) => (i + photos.length - 1) % photos.length);
            if (e.key === "Tab") {
                const buttons = ref.current.querySelectorAll("button");
                const first = buttons[0],
                    last = buttons[buttons.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        };
        window.addEventListener("keydown", key);
        return () => {
            document.body.style.overflow = overflow;
            window.removeEventListener("keydown", key);
            prior?.focus();
        };
    }, []);
    return (
        <div
            className="site-lightbox"
            onClick={(e) => {
                if (e.target === e.currentTarget) close();
            }}
            role="dialog"
            aria-modal="true"
            aria-label={tr("Photos")}
            tabIndex={-1}
            ref={ref}
        >
            <button
                className="lightbox-close"
                onClick={close}
                aria-label={tr("Close")}
            >
                <X />
            </button>
            <button
                onClick={() =>
                    setIndex((index + photos.length - 1) % photos.length)
                }
                aria-label={tr("Previous photo")}
            >
                <ChevronLeft />
            </button>
            <figure>
                <img
                    src={photos[index].url}
                    alt={photos[index].captions[locale] || ""}
                />
                <figcaption>
                    {photos[index].captions[locale]}{" "}
                    <span>
                        {index + 1} / {photos.length}
                    </span>
                </figcaption>
            </figure>
            <button
                onClick={() => setIndex((index + 1) % photos.length)}
                aria-label={tr("Next photo")}
            >
                <ChevronRight />
            </button>
        </div>
    );
}
function Website() {
    const header = useRef(null),
        menuButton = useRef(null);
    const [headerHidden, setHeaderHidden] = useState(false);
    const locale = useLocale(),
        tr = (key) => siteText(locale, key),
        [data, setData] = useState({
            contents: fixedContents,
            contact: {},
            has_space: false,
        }),
        [error, setError] = useState(false),
        [menu, setMenu] = useState(false),
        [filter, setFilter] = useState("All"),
        [photo, setPhoto] = useState(null);
    const [section = "", slug] = location.pathname.split("/").filter(Boolean);
    const href = (path) => `${path}?lang=${locale}`;
    const load = () => {
        setError(false);
        fetch("/api/public/site", { headers: { Accept: "application/json" } })
            .then((r) => {
                if (!r.ok) throw Error();
                return r.json();
            })
            .then((dynamic) =>
                setData({
                    ...dynamic,
                    contact: {},
                    contents: [...fixedContents, ...dynamic.contents],
                }),
            )
            .catch(() => setError(true));
    };
    useEffect(load, []);
    useEffect(() => {
        let last = window.scrollY,
            frame = null;
        const scroll = () => {
            if (frame !== null) return;
            frame = requestAnimationFrame(() => {
                const current = Math.max(0, window.scrollY);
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
        document.title = `${tr(routes.find((r) => r[0] === section)?.[1] || "Home")} · Club Élite des Jeunes`;
        const url = new URL(location.href);
        url.searchParams.set("lang", locale);
        history.replaceState(null, "", url);
    }, [locale, section]);
    useEffect(() => {
        if (!data || matchMedia("(prefers-reduced-motion: reduce)").matches)
            return;
        const observer = new IntersectionObserver(
            (entries) =>
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-visible");
                        observer.unobserve(entry.target);
                    }
                }),
            { threshold: 0.08 },
        );
        document.querySelectorAll("[data-reveal]").forEach((el) => {
            el.classList.add("will-reveal");
            observer.observe(el);
        });
        return () => observer.disconnect();
    }, [data, section, filter, locale]);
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
    const contents = data?.contents || [],
        list = (kind) => {
            const records = contents.filter((c) => c.kind === kind);
            return kind === "activity"
                ? records.sort(
                      (a, b) => new Date(a.starts_at) - new Date(b.starts_at),
                  )
                : records;
        },
        page = (name) =>
            contents.find((c) => c.kind === "page" && c.slug === name),
        text = (record) => record?.translations?.[locale] || {},
        cover = (record) => record?.cover || record?.photos?.[0]?.url;
    const home = page("home"),
        about = page("about");
    const icons = [Users, Sparkles, Heart, Lightbulb];
    const record = slug
        ? contents.find((c) => contentUrl(c) === location.pathname)
        : null;
    const displayDate = (date) =>
        new Date(
            date.includes("T") ? date : date.replace(" ", "T") + "+01:00",
        ).toLocaleDateString(
            { fr: "fr-FR", ar: "ar-MA", en: "en-GB" }[locale],
            {
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: "Africa/Casablanca",
            },
        );
    function Intro({ eyebrow, title, description }) {
        return (
            <Reveal className="site-intro">
                <p className="site-eyebrow">{eyebrow}</p>
                <h1>{title}</h1>
                {description && <p className="site-lead">{description}</p>}
            </Reveal>
        );
    }
    function ActivityDetail({ record }) {
        const past =
            record.starts_at && new Date(record.starts_at) < new Date();
        const time =
            record.starts_at &&
            new Date(record.starts_at).toLocaleTimeString(
                { fr: "fr-FR", ar: "ar-MA", en: "en-US" }[locale],
                {
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "Africa/Casablanca",
                },
            );
        return (
            <>
                <section className="activity-hero">
                    <Reveal className="activity-heading">
                        <p className="site-eyebrow">
                            {tr("Activities")} <span> / </span>{" "}
                            {tr(past ? "Past event" : "Let's meet")}
                        </p>
                        {record.event_id && (
                            <span className="activity-open">
                                <Users size={15} />
                                {tr("Room for everyone")}
                            </span>
                        )}
                        <h1>{text(record).title}</h1>
                        <p className="site-lead">
                            {tr("A moment to connect, discover and share.")}
                        </p>
                        <div className="activity-facts">
                            {record.starts_at && (
                                <div>
                                    <CalendarDays />
                                    <span>
                                        <small>{tr("Date")}</small>
                                        <strong>
                                            {displayDate(record.starts_at)}
                                        </strong>
                                    </span>
                                </div>
                            )}
                            {time && (
                                <div>
                                    <Clock3 />
                                    <span>
                                        <small>{tr("Time · Morocco")}</small>
                                        <strong>{time}</strong>
                                    </span>
                                </div>
                            )}
                            {record.location && (
                                <div>
                                    <MapPin />
                                    <span>
                                        <small>{tr("Location")}</small>
                                        <strong>{record.location}</strong>
                                    </span>
                                </div>
                            )}
                        </div>
                        {!past && (
                            <a
                                className="site-button"
                                href={
                                    data.has_space
                                        ? href("/space") + "&page=events"
                                        : href("/space") + "&register=1"
                                }
                            >
                                {tr(
                                    data.has_space
                                        ? "Reserve in my space"
                                        : "Join the club",
                                )}
                                <ArrowRight size={18} />
                            </a>
                        )}
                    </Reveal>
                    <Reveal
                        className={
                            "activity-visual" +
                            (!cover(record) ? " activity-no-photo" : "")
                        }
                    >
                        <img
                            src={cover(record) || "/images/club/club-logo.png"}
                            alt={
                                cover(record)
                                    ? text(record).title
                                    : "Club Élite des Jeunes"
                            }
                        />
                        <div className="activity-photo-note">
                            <Sparkles size={20} />
                            <span>
                                Club Élite des Jeunes
                                <small>
                                    {tr("Together, a little further.")}
                                </small>
                            </span>
                        </div>
                    </Reveal>
                </section>
                <section className="activity-story">
                    <Reveal className="activity-description">
                        <p className="site-eyebrow">{tr("The gathering")}</p>
                        <h2>{tr("What to expect")}</h2>
                        <div className="site-prose">
                            {(text(record).body || text(record).summary || "")
                                .split("\n\n")
                                .map((part, i) => (
                                    <p key={i}>{part}</p>
                                ))}
                        </div>
                    </Reveal>
                    <Reveal className="activity-invitation">
                        <Users size={28} />
                        <h2>
                            {tr(
                                past
                                    ? "See you next time"
                                    : "Be part of the moment",
                            )}
                        </h2>
                        <p>
                            {tr(
                                past
                                    ? "Explore the next activities and find your next gathering."
                                    : "Join the club, then reserve your place from your member space.",
                            )}
                        </p>
                        <a
                            className="site-text-link"
                            href={
                                past
                                    ? href("/activities")
                                    : data.has_space
                                      ? href("/space") + "&page=events"
                                      : href("/space") + "&register=1"
                            }
                        >
                            {tr(
                                past
                                    ? "Activities"
                                    : data.has_space
                                      ? "Reserve in my space"
                                      : "Join the club",
                            )}
                            <ArrowRight size={16} />
                        </a>
                    </Reveal>
                </section>
            </>
        );
    }
    function Cards({ records }) {
        return (
            <div className="site-cards">
                {records.map((item) => (
                    <Reveal as="article" className="site-card" key={item.id}>
                        <a
                            href={href(contentUrl(item))}
                            className="site-card-image"
                        >
                            {cover(item) ? (
                                <img
                                    loading="lazy"
                                    src={cover(item)}
                                    alt={text(item).title}
                                />
                            ) : (
                                <div className="site-image-placeholder">
                                    <Sparkles size={56} />
                                </div>
                            )}
                        </a>
                        <div className="site-card-copy">
                            {item.starts_at && (
                                <p className="site-meta">
                                    {displayDate(item.starts_at)}
                                </p>
                            )}
                            <h3>
                                <a href={href(contentUrl(item))}>
                                    {text(item).title}
                                </a>
                            </h3>
                            <p>{text(item).summary}</p>
                            <a
                                className="site-text-link"
                                href={href(contentUrl(item))}
                            >
                                {tr(
                                    item.kind === "album"
                                        ? "Open album"
                                        : "Read more",
                                )}
                            </a>
                        </div>
                    </Reveal>
                ))}
            </div>
        );
    }
    const Join = () => (
        <Reveal as="section" className="site-join">
            <div className="join-orbit" aria-hidden="true" />
            <p className="site-eyebrow">CLUB ÉLITE DES JEUNES</p>
            <h2>{tr("Your next chapter starts here.")}</h2>
            <p>
                {tr(
                    "Bring your ideas, your curiosity and your energy. We’ll make room for the rest, together.",
                )}
            </p>
            <a
                className="site-button white"
                href={
                    data?.has_space
                        ? href("/space")
                        : href("/space") + "&register=1"
                }
            >
                {tr(data?.has_space ? "My space" : "Join the club")}
            </a>
            <small>
                {tr("Apply online. Receive your QR pass. Meet your community.")}
            </small>
        </Reveal>
    );
    return (
        <div className="public-site" id="top">
            <a className="site-skip" href="#main">
                {tr("Skip to content")}
            </a>
            <header
                ref={header}
                className={`site-header ${headerHidden && !menu ? "is-scroll-hidden" : ""}`}
                onFocusCapture={() => setHeaderHidden(false)}
            >
                <a
                    className="site-brand"
                    href={href("/")}
                    aria-label="Club Élite des Jeunes"
                >
                    <img
                        src="/images/club/club-logo.png"
                        alt=""
                        width="64"
                        height="64"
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
                    {menu ? <X /> : <Menu />}
                </button>
                <nav
                    id="site-navigation"
                    className={menu ? "is-open" : ""}
                    aria-label={tr("Menu")}
                >
                    {routes.slice(1, 6).map(([path, label]) => (
                        <a
                            className="site-desktop-link"
                            key={path}
                            href={href("/" + path)}
                            aria-current={section === path ? "page" : undefined}
                        >
                            {tr(label)}
                        </a>
                    ))}
                    <div className="mobile-menu-primary">
                        {[
                            ["/", "Home", !section],
                            [
                                "/activities",
                                "Matches",
                                section === "activities",
                            ],
                            [
                                "/about",
                                "Teams",
                                section === "about" &&
                                    location.hash === "#team",
                            ],
                            ["/news", "News", section === "news"],
                        ].map(([path, label, active]) => (
                            <a
                                key={label}
                                href={
                                    href(path) +
                                    (label === "Teams" ? "#team" : "")
                                }
                                aria-current={active ? "page" : undefined}
                                onClick={() => setMenu(false)}
                            >
                                {tr(label)}
                                <ArrowRight size={18} aria-hidden="true" />
                            </a>
                        ))}
                    </div>
                    <div className="mobile-menu-secondary">
                        {[
                            ["about", "About"],
                            ["programs", "Programs"],
                            ["albums", "Albums"],
                            ["achievements", "Achievements"],
                            ["contact", "Contact"],
                        ].map(([path, label]) => (
                            <a
                                key={path}
                                href={href("/" + path)}
                                onClick={() => setMenu(false)}
                            >
                                {tr(label)}
                            </a>
                        ))}
                    </div>
                    <div className="mobile-menu-account">
                        <a
                            className="site-button"
                            href={
                                data.has_space
                                    ? href("/space")
                                    : href("/space") + "&register=1"
                            }
                        >
                            {tr(data.has_space ? "My space" : "Join the club")}
                        </a>
                        {!data.has_space && (
                            <a className="mobile-sign-in" href={href("/space")}>
                                {tr("Sign in")}
                            </a>
                        )}
                    </div>
                </nav>
                <div className="site-header-actions">
                    <a
                        className={
                            "mobile-header-account" +
                            (data.has_space ? " is-member" : "")
                        }
                        href={
                            data.has_space
                                ? href("/space")
                                : href("/space") + "&register=1"
                        }
                        aria-label={tr(
                            data.has_space ? "My space" : "Join the club",
                        )}
                    >
                        {data.has_space ? <UserRound size={21} /> : tr("Join")}
                    </a>
                    <LanguageSwitcher />
                    {!data?.has_space && (
                        <a className="site-login" href={href("/space")}>
                            {tr("Sign in")}
                        </a>
                    )}
                    <a
                        className="site-button compact site-desktop-account"
                        href={
                            data?.has_space
                                ? href("/space")
                                : href("/space") + "&register=1"
                        }
                    >
                        {tr(data?.has_space ? "My space" : "Join the club")}
                    </a>
                </div>
            </header>
            {menu && (
                <div
                    className="mobile-menu-backdrop"
                    onClick={() => setMenu(false)}
                    aria-hidden="true"
                />
            )}
            <main id="main">
                {!data &&
                    (error ? (
                        <div className="site-loading" role="alert">
                            <h1>{tr("Unable to load the website.")}</h1>
                            <button className="site-button" onClick={load}>
                                {tr("Try again")}
                            </button>
                        </div>
                    ) : (
                        <div className="site-loading" role="status">
                            {tr("Loading the club…")}
                        </div>
                    ))}
                {data && !section && (
                    <>
                        <section className="site-hero site-container">
                            <div className="hero-wording">
                                <p className="site-eyebrow">
                                    {tr("A generation of possibilities.")}
                                </p>
                                <h1>{text(home).title}</h1>
                                <p className="site-lead">
                                    {text(home).summary}
                                </p>
                                <div className="site-hero-actions">
                                    <a
                                        className="site-button"
                                        href={
                                            data.has_space
                                                ? href("/space")
                                                : href("/space") + "&register=1"
                                        }
                                    >
                                        {tr(
                                            data.has_space
                                                ? "My space"
                                                : "Join the club",
                                        )}
                                    </a>
                                    <a
                                        className="site-text-link"
                                        href={href("/about")}
                                    >
                                        {tr("Discover our story")}
                                    </a>
                                </div>
                                <div className="hero-bottom-note">
                                    <div
                                        className="hero-symbols"
                                        aria-hidden="true"
                                    >
                                        <Users />
                                        <Sparkles />
                                        <Heart />
                                    </div>
                                    <p>
                                        {tr(
                                            "Real connections. Shared ambitions.",
                                        )}
                                    </p>
                                </div>
                            </div>
                            <div className="hero-art">
                                <div className="hero-halo" />
                                <img
                                    className="hero-main-photo"
                                    src={cover(home)}
                                    alt={tr("LIFE AT THE CLUB")}
                                    fetchPriority="high"
                                />
                                <div className="hero-photo-label">
                                    <Sparkles />
                                    <span>
                                        {tr("Together, we go further.")}
                                    </span>
                                </div>
                                <div className="hero-seal" aria-hidden="true">
                                    ✳
                                </div>
                            </div>
                        </section>
                        <div className="site-ribbon">
                            <span>{tr("Learn. Create. Contribute.")}</span>
                            <span aria-hidden="true">✳</span>
                            <span>{tr("Together, we go further.")}</span>
                            <span aria-hidden="true">✳</span>
                        </div>
                        <section className="site-container site-section site-about-split">
                            <Reveal className="about-photo">
                                <img
                                    src={cover(about)}
                                    alt={text(about).title}
                                    loading="lazy"
                                />
                                <span
                                    className="photo-corner"
                                    aria-hidden="true"
                                >
                                    ✳
                                </span>
                            </Reveal>
                            <Reveal className="about-wording">
                                <p className="site-eyebrow">
                                    {tr("OUR STORY")}
                                </p>
                                <h2>
                                    {tr("More than a club. A place to belong.")}
                                </h2>
                                <p className="site-lead">
                                    {text(about).summary}
                                </p>
                                <a
                                    className="site-text-link"
                                    href={href("/about")}
                                >
                                    {tr("Discover our story")}
                                </a>
                            </Reveal>
                        </section>
                        <section className="site-program-section">
                            <div className="site-container">
                                <Reveal className="section-heading">
                                    <div>
                                        <p className="site-eyebrow">
                                            {tr("FIND YOUR PATH")}
                                        </p>
                                        <h2>
                                            {tr(
                                                "A little curiosity. A world to explore.",
                                            )}
                                        </h2>
                                    </div>
                                    <a
                                        className="site-text-link"
                                        href={href("/programs")}
                                    >
                                        {tr("Explore our programs")}
                                    </a>
                                </Reveal>
                                <div className="program-grid">
                                    {list("program")
                                        .slice(0, 4)
                                        .map((program, index) => {
                                            const Icon = icons[index % 4];
                                            return (
                                                <Reveal
                                                    as="article"
                                                    className="program-tile"
                                                    key={program.id}
                                                >
                                                    <Icon size={32} />
                                                    <h3>
                                                        <a
                                                            href={href(
                                                                contentUrl(
                                                                    program,
                                                                ),
                                                            )}
                                                        >
                                                            {
                                                                text(program)
                                                                    .title
                                                            }
                                                        </a>
                                                    </h3>
                                                    <p>
                                                        {text(program).summary}
                                                    </p>
                                                    <a
                                                        href={href(
                                                            contentUrl(program),
                                                        )}
                                                        className="site-text-link"
                                                    >
                                                        {tr(
                                                            "Explore this program",
                                                        )}
                                                    </a>
                                                </Reveal>
                                            );
                                        })}
                                </div>
                            </div>
                        </section>
                        <section className="site-container site-section">
                            <Reveal className="section-heading">
                                <div>
                                    <p className="site-eyebrow">
                                        {tr("ON THE AGENDA")}
                                    </p>
                                    <h2>{tr("Our next moments together.")}</h2>
                                </div>
                                <a
                                    className="site-text-link"
                                    href={href("/activities")}
                                >
                                    {tr("All activities")}
                                </a>
                            </Reveal>
                            {list("activity").filter(
                                (c) =>
                                    c.starts_at &&
                                    new Date(c.starts_at) >= new Date(),
                            ).length ? (
                                <Cards
                                    records={list("activity")
                                        .filter(
                                            (c) =>
                                                c.starts_at &&
                                                new Date(c.starts_at) >=
                                                    new Date(),
                                        )
                                        .slice(0, 3)}
                                />
                            ) : (
                                <Reveal className="site-empty">
                                    <Sparkles />
                                    <div>
                                        <h3>
                                            {tr(
                                                "New gatherings are on their way.",
                                            )}
                                        </h3>
                                        <p>
                                            {tr(
                                                "Our next activities will appear here when announced by the club.",
                                            )}
                                        </p>
                                    </div>
                                </Reveal>
                            )}
                        </section>
                        <section className="site-albums-section">
                            <div className="site-container">
                                <Reveal className="section-heading">
                                    <div>
                                        <p className="site-eyebrow">
                                            {tr("LIFE AT THE CLUB")}
                                        </p>
                                        <h2>
                                            {tr(
                                                "Small moments. Lasting memories.",
                                            )}
                                        </h2>
                                    </div>
                                    <a
                                        className="site-text-link"
                                        href={href("/albums")}
                                    >
                                        {tr("Explore the albums")}
                                    </a>
                                </Reveal>
                                <div className="home-photo-strip">
                                    {list("album")
                                        .flatMap((a) =>
                                            a.photos.map((p) => ({
                                                ...p,
                                                album: a,
                                            })),
                                        )
                                        .slice(0, 3)
                                        .map((p) => (
                                            <Reveal
                                                key={p.id}
                                                className="home-photo"
                                            >
                                                <a
                                                    href={href(
                                                        contentUrl(p.album),
                                                    )}
                                                >
                                                    <img
                                                        loading="lazy"
                                                        src={p.url}
                                                        alt={p.captions[locale]}
                                                    />
                                                </a>
                                            </Reveal>
                                        ))}
                                </div>
                            </div>
                        </section>
                        {list("news").length > 0 && (
                            <section className="site-container site-section">
                                <Reveal className="section-heading">
                                    <h2>{tr("What’s new at the club?")}</h2>
                                    <a
                                        className="site-text-link"
                                        href={href("/news")}
                                    >
                                        {tr("News")}
                                    </a>
                                </Reveal>
                                <Cards records={list("news").slice(0, 3)} />
                            </section>
                        )}
                        {list("achievement").length > 0 && (
                            <section className="site-container site-section">
                                <Reveal className="section-heading">
                                    <h2>
                                        {tr(
                                            "Ideas that become something real.",
                                        )}
                                    </h2>
                                </Reveal>
                                <Cards
                                    records={list("achievement").slice(0, 3)}
                                />
                            </section>
                        )}
                        <div className="site-container site-section">
                            <Join />
                        </div>
                    </>
                )}
                {data && section === "about" && (
                    <>
                        <div className="site-container">
                            <Intro
                                eyebrow={tr("About")}
                                title={text(about).title}
                                description={text(about).summary}
                            />
                            <Reveal className="site-wide-photo">
                                <img
                                    src={cover(about)}
                                    alt={text(about).title}
                                />
                            </Reveal>
                            <section className="site-section editorial-grid">
                                {list("about-section")
                                    .filter((item) => item.slug !== "team")
                                    .map((item) => (
                                        <Reveal key={item.id}>
                                            <span
                                                className="editorial-symbol"
                                                aria-hidden="true"
                                            >
                                                ✳
                                            </span>
                                            <h2>{text(item).title}</h2>
                                            <p className="about-section-copy">
                                                {text(item).summary}
                                            </p>
                                            {text(item).body && (
                                                <p className="about-section-copy">
                                                    {text(item).body}
                                                </p>
                                            )}
                                        </Reveal>
                                    ))}
                            </section>
                            <section
                                id="team"
                                className="about-team site-section"
                            >
                                {list("about-section")
                                    .filter((item) => item.slug === "team")
                                    .map((item) => (
                                        <Reveal
                                            className="section-heading"
                                            key={item.id}
                                        >
                                            <div>
                                                <p className="site-eyebrow">
                                                    Club Élite des Jeunes
                                                </p>
                                                <h2>{text(item).title}</h2>
                                                <p className="site-lead about-section-copy">
                                                    {text(item).summary}
                                                </p>
                                                {text(item).body && (
                                                    <p className="about-section-copy">
                                                        {text(item).body}
                                                    </p>
                                                )}
                                            </div>
                                        </Reveal>
                                    ))}
                                <TeamCarousel
                                    members={list("team")}
                                    locale={locale}
                                />
                            </section>
                            <Join />
                        </div>
                    </>
                )}
                {data &&
                    [
                        "programs",
                        "activities",
                        "albums",
                        "news",
                        "achievements",
                    ].includes(section) &&
                    !slug && (
                        <div className="site-container">
                            <Intro
                                eyebrow={tr(
                                    routes.find((r) => r[0] === section)[1],
                                )}
                                title={tr(
                                    {
                                        programs:
                                            "Four paths. Your own way forward.",
                                        activities: "The club, in motion.",
                                        albums: "Our memories, together.",
                                        news: "What’s new at the club?",
                                        achievements:
                                            "Ideas that become something real.",
                                    }[section],
                                )}
                                description={tr(
                                    {
                                        programs:
                                            "No experience required. Curiosity is a good start.",
                                        activities:
                                            "Discover what’s coming and revisit what brought us together.",
                                        albums: "Explore the faces, conversations and ideas that make the club.",
                                        news: "Announcements and stories from our community.",
                                        achievements:
                                            "Projects, partnerships and milestones, shared as they happen.",
                                    }[section],
                                )}
                            />
                            {section === "activities" && (
                                <div className="site-filters">
                                    {["All", "Upcoming", "Past"].map((key) => (
                                        <button
                                            key={key}
                                            aria-pressed={filter === key}
                                            onClick={() => setFilter(key)}
                                        >
                                            {tr(key)}
                                        </button>
                                    ))}
                                </div>
                            )}
                            {(() => {
                                const kind = {
                                    programs: "program",
                                    activities: "activity",
                                    albums: "album",
                                    news: "news",
                                    achievements: "achievement",
                                }[section];
                                const records = list(kind).filter(
                                    (c) =>
                                        section !== "activities" ||
                                        filter === "All" ||
                                        new Date(c.starts_at) >= new Date() ===
                                            (filter === "Upcoming"),
                                );
                                return records.length ? (
                                    <Cards records={records} />
                                ) : (
                                    <div className="site-empty">
                                        <Sparkles />
                                        <p>
                                            {tr(
                                                {
                                                    activities:
                                                        "Our next activities will appear here when announced by the club.",
                                                    albums: "No albums published yet.",
                                                    news: "News will be shared here soon.",
                                                    achievements:
                                                        "Our achievements will be documented here.",
                                                    programs:
                                                        "No experience required. Curiosity is a good start.",
                                                }[section],
                                            )}
                                        </p>
                                    </div>
                                );
                            })()}
                            <div className="site-section">
                                <Join />
                            </div>
                        </div>
                    )}
                {data && record && (
                    <div className="site-container site-detail">
                        <a
                            className="site-text-link back-link"
                            href={href("/" + section)}
                        >
                            {tr("Back to the collection")}
                        </a>
                        {record.kind === "activity" ? (
                            <ActivityDetail record={record} />
                        ) : (
                            <>
                                <Intro
                                    eyebrow={tr(
                                        routes.find(
                                            (r) => r[0] === section,
                                        )?.[1] || "About",
                                    )}
                                    title={text(record).title}
                                    description={text(record).summary}
                                />
                                {record.starts_at && (
                                    <p className="site-date">
                                        {displayDate(record.starts_at)}
                                    </p>
                                )}
                                {record.location && (
                                    <p className="site-date">
                                        <MapPin size={18} aria-hidden="true" />{" "}
                                        {record.location}
                                    </p>
                                )}
                                {cover(record) && (
                                    <Reveal className="site-wide-photo">
                                        <img
                                            src={cover(record)}
                                            alt={text(record).title}
                                        />
                                    </Reveal>
                                )}
                                <Reveal className="site-prose">
                                    {(text(record).body || "")
                                        .split("\n\n")
                                        .map((part, i) => (
                                            <p key={i}>{part}</p>
                                        ))}
                                </Reveal>
                                {record.kind === "activity" && (
                                    <a
                                        className="site-button"
                                        href={
                                            data.has_space
                                                ? href("/space") +
                                                  "&page=events"
                                                : href("/space") + "&register=1"
                                        }
                                    >
                                        {tr(
                                            data.has_space
                                                ? "Reserve in my space"
                                                : "Join the club",
                                        )}
                                    </a>
                                )}
                            </>
                        )}
                        {record.photos.length > 0 && (
                            <div className="site-gallery">
                                {record.photos.map((p, i) => (
                                    <Reveal key={p.id}>
                                        <button
                                            onClick={() => setPhoto(i)}
                                            aria-label={p.captions[locale]}
                                        >
                                            <img
                                                src={p.url}
                                                alt={p.captions[locale]}
                                                loading="lazy"
                                            />
                                        </button>
                                    </Reveal>
                                ))}
                            </div>
                        )}
                        {photo !== null && (
                            <Lightbox
                                photos={record.photos}
                                index={photo}
                                setIndex={setPhoto}
                                close={() => setPhoto(null)}
                                locale={locale}
                                tr={tr}
                            />
                        )}
                    </div>
                )}
                {data && section === "contact" && (
                    <div className="site-container">
                        <Intro
                            eyebrow={tr("Contact")}
                            title={text(page("contact")).title}
                            description={text(page("contact")).summary}
                        />
                        <section className="contact-grid">
                            <Reveal className="contact-panel">
                                <h2>{tr("Official contact details")}</h2>
                                {!data.contact.email &&
                                    !data.contact.phone &&
                                    !data.contact.address?.[locale] && (
                                        <p>
                                            {tr(
                                                "Contact details are being confirmed.",
                                            )}
                                        </p>
                                    )}
                                {data.contact.email && (
                                    <a href={`mailto:${data.contact.email}`}>
                                        <Mail />
                                        {data.contact.email}
                                    </a>
                                )}
                                {data.contact.phone && (
                                    <a
                                        href={`tel:${data.contact.phone.replace(/[^+0-9]/g, "")}`}
                                    >
                                        <Phone />
                                        {data.contact.phone}
                                    </a>
                                )}
                                {data.contact.address?.[locale] && (
                                    <p>
                                        <MapPin />
                                        {data.contact.address[locale]}
                                    </p>
                                )}
                                {["instagram", "facebook"].map(
                                    (network) =>
                                        data.contact[network] && (
                                            <a
                                                key={network}
                                                href={data.contact[network]}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            >
                                                {network === "instagram"
                                                    ? "Instagram"
                                                    : "Facebook"}
                                            </a>
                                        ),
                                )}
                            </Reveal>
                            <Reveal className="contact-panel accent">
                                <h2>{tr("Already a member?")}</h2>
                                <p>
                                    {tr(
                                        "Use Feedback in your space to reach the administration.",
                                    )}
                                </p>
                                <a
                                    href={href("/space")}
                                    className="site-button"
                                >
                                    {tr("My space")}
                                </a>
                            </Reveal>
                        </section>
                        <p className="site-prose">
                            {text(page("contact")).body}
                        </p>
                    </div>
                )}
                {data && section === "privacy" && (
                    <div className="site-container">
                        <Intro
                            eyebrow={tr("Privacy")}
                            title={text(page("privacy")).title}
                            description={text(page("privacy")).summary}
                        />
                        <div className="site-prose">
                            {(text(page("privacy")).body || "")
                                .split("\n\n")
                                .map((p, i) => (
                                    <p key={i}>{p}</p>
                                ))}
                        </div>
                    </div>
                )}
            </main>
            <footer className="site-footer">
                <div className="site-container">
                    <div className="footer-main">
                        <div>
                            <a className="footer-brand" href={href("/")}>
                                Club Élite des Jeunes
                                <span>نادي نخبة الشباب</span>
                            </a>
                            <p>{tr("Youthful energy. Shared impact.")}</p>
                        </div>
                        <nav aria-label="Footer">
                            {routes.slice(1).map(([path, label]) => (
                                <a key={path} href={href("/" + path)}>
                                    {tr(label)}
                                </a>
                            ))}
                        </nav>
                        <a className="site-button white" href={href("/space")}>
                            {tr(data?.has_space ? "My space" : "Sign in")}
                        </a>
                    </div>
                    <div className="footer-bottom">
                        <span>
                            © {new Date().getFullYear()} Club Élite des Jeunes
                        </span>
                        <span className="creator-credit">
                            Created by <strong>Khalid</strong>
                        </span>
                        <a href={href("/privacy")}>{tr("Privacy")}</a>
                        <a href="#top">{tr("Back to top")}</a>
                    </div>
                </div>
            </footer>
        </div>
    );
}
createRoot(document.getElementById("public-root")).render(<Website />);

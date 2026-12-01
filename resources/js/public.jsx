import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
    UserRound,
    CalendarDays,
    Clock3,
    ArrowRight,
    X,
    ChevronLeft,
    ChevronRight,
    Users,
    Mail,
    Phone,
    MapPin,
} from "lucide-react";
import { useLocale, setLanguage, LanguageSwitcher } from "./i18n";
import { siteText, contentUrl } from "./siteWords";
import "../css/public.css";
import TeamCarousel from "./TeamCarousel";
import { SocialBar, SocialList, socialLinks } from "./SocialLinks";
import fixedContents from "./siteContent.json";
import { useSiteMotion, useMenuMotion } from "./motion";

const requestedLanguage = new URLSearchParams(location.search).get("lang");
if (["fr", "ar", "en"].includes(requestedLanguage))
    setLanguage(requestedLanguage);
const clubName = "Club Élite des Jeunes";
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
const localeTags = { fr: "fr-FR", ar: "ar-MA", en: "en-GB" };
const emptyProfile = {
    city: {},
    founded_year: null,
    members_count: null,
    highlights: [],
};
const prefersReducedMotion = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Props that make an element slide in once it scrolls into view.
 * The index staggers siblings so lists appear one item after another.
 */
const reveal = (index = 0, kind = "up") => ({
    "data-reveal": kind,
    style: { "--reveal-index": index },
});

/**
 * Counts from 0 to `value` the first time the number becomes visible.
 * Screen readers always get the final value.
 */
function CountUp({ value, format = (number) => String(number) }) {
    const ref = useRef(null);
    const [current, setCurrent] = useState(() =>
        prefersReducedMotion() ? value : 0,
    );
    useEffect(() => {
        if (prefersReducedMotion()) {
            setCurrent(value);
            return;
        }
        let frame = null;
        const run = () => {
            const start = performance.now(),
                duration = 1600;
            const step = (now) => {
                const progress = Math.min(1, (now - start) / duration);
                const eased = 1 - Math.pow(1 - progress, 3);
                setCurrent(Math.round(value * eased));
                if (progress < 1) frame = requestAnimationFrame(step);
            };
            frame = requestAnimationFrame(step);
        };
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    observer.disconnect();
                    run();
                }
            },
            { threshold: 0.4 },
        );
        observer.observe(ref.current);
        return () => {
            observer.disconnect();
            if (frame !== null) cancelAnimationFrame(frame);
        };
    }, [value]);
    return (
        <span ref={ref} className="count-up">
            <span aria-hidden="true">{format(current)}</span>
            <span className="visually-hidden">{format(value)}</span>
        </span>
    );
}
/**
 * A prose block that collapses to a few lines when the text is long.
 */
function ReadMore({ paragraphs, tr, limit = 420 }) {
    const [open, setOpen] = useState(false);
    const long = paragraphs.join("").length > limit;
    return (
        <>
            <div
                className={"site-prose" + (long && !open ? " is-clamped" : "")}
            >
                {paragraphs.map((part, i) => (
                    <p key={i}>{part}</p>
                ))}
            </div>
            {long && (
                <button
                    type="button"
                    className="read-more"
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                >
                    {tr(open ? "Read less" : "Read more")}
                </button>
            )}
        </>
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
        navigation = useRef(null),
        menuButton = useRef(null);
    const [headerHidden, setHeaderHidden] = useState(false);
    const locale = useLocale(),
        tr = (key) => siteText(locale, key),
        [data, setData] = useState({
            contents: fixedContents,
            profile: emptyProfile,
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
                    profile: dynamic.profile || emptyProfile,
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
        document.title = `${tr(routes.find((r) => r[0] === section)?.[1] || "Home")} · ${clubName}`;
        const url = new URL(location.href);
        url.searchParams.set("lang", locale);
        history.replaceState(null, "", url);
    }, [locale, section]);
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
    useSiteMotion([data, section, locale]);
    /**
     * Links to another page leave the menu open: the browser is about to load
     * that page, and closing would cut the animation short. Same-page links close it.
     */
    const closeIfStaying = (event) => {
        if (new URL(event.currentTarget.href).pathname === location.pathname)
            setMenu(false);
    };
    useMenuMotion(menu, {
        nav: navigation,
        toggle: menuButton,
    });
    const contents = data?.contents || [],
        list = (kind) => {
            const records = contents.filter((c) => c.kind === kind);
            return kind === "activity"
                ? records.sort(
                      (a, b) =>
                          (a.starts_at ? new Date(a.starts_at) : Infinity) -
                          (b.starts_at ? new Date(b.starts_at) : Infinity),
                  )
                : records;
        },
        page = (name) =>
            contents.find((c) => c.kind === "page" && c.slug === name),
        text = (record) => record?.translations?.[locale] || {},
        cover = (record) => record?.cover || record?.photos?.[0]?.url;
    const home = page("home"),
        about = page("about");
    const record = slug
        ? contents.find((c) => contentUrl(c) === location.pathname)
        : null;
    const toDate = (date) =>
        new Date(date.includes("T") ? date : date.replace(" ", "T") + "+01:00");
    const formatDate = (date, options) =>
        toDate(date).toLocaleDateString(localeTags[locale], {
            timeZone: "Africa/Casablanca",
            ...options,
        });
    const displayDate = (date) =>
        formatDate(date, { day: "numeric", month: "long", year: "numeric" });
    const displayTime = (date) =>
        toDate(date).toLocaleTimeString(localeTags[locale], {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "Africa/Casablanca",
        });
    const joinLink = data.has_space
        ? href("/space")
        : href("/space") + "&register=1";
    const joinLabel = tr(data.has_space ? "My space" : "Join the club");
    const profile = data.profile || emptyProfile;
    const city = profile.city?.[locale] || profile.city?.fr || "";
    const groupedNumber = (number) => number.toLocaleString(localeTags[locale]);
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
    const highlights = (profile.highlights || []).filter(
        (item) => item.title?.[locale] || item.title?.fr,
    );
    /** An activity without a date is announced as coming soon, so it is still upcoming. */
    const isUpcoming = (record) =>
        !record.starts_at || new Date(record.starts_at) >= new Date();
    const upcoming = list("activity").filter(isUpcoming);
    const albumPhotos = list("album").flatMap((a) =>
        a.photos.map((p) => ({ ...p, album: a })),
    );
    function Intro({ eyebrow, title, description }) {
        return (
            <header className="site-intro" {...reveal()}>
                <p className="site-crumbs">
                    <a href={href("/")}>{clubName}</a>
                    <span aria-hidden="true">/</span>
                    <span>{eyebrow}</span>
                </p>
                <h1>{title}</h1>
                {description && <p className="site-lead">{description}</p>}
            </header>
        );
    }
    function SectionHead({ title, link, label, children }) {
        return (
            <div className="section-heading" {...reveal()}>
                <div>
                    <h2>{title}</h2>
                    {children}
                </div>
                {link && (
                    <a className="site-text-link" href={link}>
                        {label}
                        <ArrowRight size={16} aria-hidden="true" />
                    </a>
                )}
            </div>
        );
    }
    function Facts({ className = "" }) {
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
    function Highlights() {
        return (
            <ol className="highlight-list">
                {highlights.map((item, index) => (
                    <li key={index} {...reveal(index)}>
                        <p className="highlight-date">
                            {item.date
                                ? formatDate(item.date, {
                                      month: "long",
                                      year: "numeric",
                                  })
                                : String(index + 1).padStart(2, "0")}
                        </p>
                        <h3>{item.title[locale] || item.title.fr}</h3>
                        {(item.summary?.[locale] || item.summary?.fr) && (
                            <p>{item.summary[locale] || item.summary.fr}</p>
                        )}
                    </li>
                ))}
            </ol>
        );
    }
    function Agenda({ records }) {
        return (
            <ol className="agenda-list">
                {records.map((item, index) => (
                    <li key={item.id} {...reveal(index)}>
                        <a className="agenda-row" href={href(contentUrl(item))}>
                            {item.starts_at ? (
                                <time
                                    className="agenda-date"
                                    dateTime={item.starts_at}
                                >
                                    <strong>
                                        {formatDate(item.starts_at, {
                                            day: "numeric",
                                        })}
                                    </strong>
                                    <span>
                                        {formatDate(item.starts_at, {
                                            month: "short",
                                        })}
                                    </span>
                                </time>
                            ) : (
                                <span className="agenda-date is-soon">
                                    {tr("Soon")}
                                </span>
                            )}
                            <span className="agenda-copy">
                                <span className="agenda-meta">
                                    {item.starts_at
                                        ? `${formatDate(item.starts_at, { weekday: "long" })} · ${displayTime(item.starts_at)}`
                                        : tr("Date coming soon")}
                                    {item.location && ` · ${item.location}`}
                                </span>
                                <strong>{text(item).title}</strong>
                                {text(item).summary && (
                                    <span className="agenda-summary">
                                        {text(item).summary}
                                    </span>
                                )}
                            </span>
                            <ArrowRight
                                className="agenda-arrow"
                                size={20}
                                aria-hidden="true"
                            />
                        </a>
                    </li>
                ))}
            </ol>
        );
    }
    function ActivityDetail({ record }) {
        const past =
            record.starts_at && new Date(record.starts_at) < new Date();
        const time = record.starts_at && displayTime(record.starts_at);
        return (
            <>
                <section className="activity-hero">
                    <div className="activity-heading" {...reveal()}>
                        <p className="site-crumbs">
                            <a href={href("/activities")}>{tr("Activities")}</a>
                            <span aria-hidden="true">/</span>
                            <span>{tr(past ? "Past event" : "Upcoming")}</span>
                        </p>
                        <h1>{text(record).title}</h1>
                        {record.event_id && !past && (
                            <p className="activity-open">
                                <Users size={16} aria-hidden="true" />
                                {tr(
                                    "Open to every member, no limit on places.",
                                )}
                            </p>
                        )}
                        <dl className="activity-facts">
                            <div>
                                <dt>
                                    <CalendarDays size={16} />
                                    {tr("Date")}
                                </dt>
                                <dd>
                                    {record.starts_at
                                        ? displayDate(record.starts_at)
                                        : tr("Date coming soon")}
                                </dd>
                            </div>
                            {time && (
                                <div>
                                    <dt>
                                        <Clock3 size={16} />
                                        {tr("Time · Morocco")}
                                    </dt>
                                    <dd>{time}</dd>
                                </div>
                            )}
                            {record.location && (
                                <div>
                                    <dt>
                                        <MapPin size={16} />
                                        {tr("Location")}
                                    </dt>
                                    <dd>{record.location}</dd>
                                </div>
                            )}
                        </dl>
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
                    </div>
                    <figure
                        className={
                            "activity-visual" +
                            (!cover(record) ? " activity-no-photo" : "")
                        }
                        {...reveal(1, "image")}
                    >
                        <img
                            src={cover(record) || "/images/club/club-logo.png"}
                            alt={cover(record) ? text(record).title : clubName}
                        />
                    </figure>
                </section>
                <section className="activity-story">
                    <div className="activity-description" {...reveal()}>
                        <h2>{tr("About this activity")}</h2>
                        <ReadMore
                            tr={tr}
                            paragraphs={(
                                text(record).body ||
                                text(record).summary ||
                                ""
                            ).split("\n\n")}
                        />
                    </div>
                    <aside className="activity-invitation" {...reveal(1)}>
                        <h2>
                            {tr(
                                past
                                    ? "This activity has taken place"
                                    : "How to take part",
                            )}
                        </h2>
                        <p>
                            {tr(
                                past
                                    ? "See what is coming next on the club agenda."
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
                    </aside>
                </section>
            </>
        );
    }
    function Cards({ records }) {
        return (
            <div className="site-cards">
                {records.map((item, index) => (
                    <article
                        className="site-card"
                        key={item.id}
                        {...reveal(index % 3)}
                    >
                        <a
                            href={href(contentUrl(item))}
                            className="site-card-image"
                            tabIndex={-1}
                            aria-hidden="true"
                        >
                            {cover(item) ? (
                                <img loading="lazy" src={cover(item)} alt="" />
                            ) : (
                                <span className="site-image-placeholder">
                                    {item.starts_at ? (
                                        <>
                                            <strong>
                                                {formatDate(item.starts_at, {
                                                    day: "numeric",
                                                })}
                                            </strong>
                                            {formatDate(item.starts_at, {
                                                month: "long",
                                            })}
                                        </>
                                    ) : item.kind === "activity" ? (
                                        <strong className="is-soon">
                                            {tr("Soon")}
                                        </strong>
                                    ) : (
                                        <img
                                            src="/images/club/club-logo.png"
                                            alt=""
                                        />
                                    )}
                                </span>
                            )}
                        </a>
                        <div className="site-card-copy">
                            {(item.starts_at || item.kind === "activity") && (
                                <p className="site-meta">
                                    {item.starts_at
                                        ? displayDate(item.starts_at)
                                        : tr("Date coming soon")}
                                    {item.location && ` · ${item.location}`}
                                </p>
                            )}
                            <h3>
                                <a href={href(contentUrl(item))}>
                                    {text(item).title}
                                </a>
                            </h3>
                            <p>{text(item).summary}</p>
                        </div>
                    </article>
                ))}
            </div>
        );
    }
    const Join = () => (
        <section className="site-join">
            <div className="site-container join-grid">
                <div {...reveal()}>
                    <h2>{tr("How to join the club")}</h2>
                    <p>
                        {tr(
                            "Membership is open to young people who want to take part. It takes three steps.",
                        )}
                    </p>
                    <a className="site-button white" href={joinLink}>
                        {joinLabel}
                        <ArrowRight size={18} aria-hidden="true" />
                    </a>
                </div>
                <ol className="join-steps">
                    <li {...reveal(0)}>
                        <strong>{tr("Apply online")}</strong>
                        <span>
                            {tr(
                                "Fill in the short form with your name and contact details.",
                            )}
                        </span>
                    </li>
                    <li {...reveal(1)}>
                        <strong>{tr("Get your QR pass")}</strong>
                        <span>
                            {tr(
                                "Once the team validates your request, your pass appears in your member space.",
                            )}
                        </span>
                    </li>
                    <li {...reveal(2)}>
                        <strong>{tr("Come to an activity")}</strong>
                        <span>
                            {tr(
                                "Reserve your place and show your pass at the entrance.",
                            )}
                        </span>
                    </li>
                </ol>
            </div>
        </section>
    );
    const intros = {
        programs: [
            "Our programmes",
            "Four areas of work. You can join one or several, with no previous experience.",
        ],
        activities: [
            "Club agenda",
            "Upcoming activities open to members, and the ones that have already taken place.",
        ],
        albums: [
            "Photo albums",
            "Photos taken during the club’s meetings and activities.",
        ],
        news: ["Club news", "Announcements and updates from the club."],
        achievements: [
            "What the club has achieved",
            "Projects, partnerships and milestones, added as they happen.",
        ],
    };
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
                    aria-label={clubName}
                >
                    <img
                        src="/images/club/club-logo.png"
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
                                onClick={closeIfStaying}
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
                                onClick={closeIfStaying}
                            >
                                {tr(label)}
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
                    {!data?.has_space && (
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
            <SocialBar socials={profile.socials} tr={tr} />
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
                        <section className="site-hero">
                            <div className="site-container hero-grid">
                                <div className="hero-wording">
                                    <p className="hero-kicker" {...reveal(0)}>
                                        {clubName}
                                        {city && <span>{city}</span>}
                                    </p>
                                    <h1 {...reveal(1)}>{text(home).title}</h1>
                                    <p className="site-lead" {...reveal(2)}>
                                        {text(home).summary}
                                    </p>
                                    <div
                                        className="site-hero-actions"
                                        {...reveal(3)}
                                    >
                                        <a
                                            className="site-button"
                                            href={joinLink}
                                        >
                                            {joinLabel}
                                            <ArrowRight
                                                size={18}
                                                aria-hidden="true"
                                            />
                                        </a>
                                        <a
                                            className="site-text-link"
                                            href={href("/about")}
                                        >
                                            {tr("About the club")}
                                        </a>
                                    </div>
                                </div>
                                <figure
                                    className="hero-figure"
                                    {...reveal(1, "image")}
                                >
                                    <img
                                        src={cover(home)}
                                        alt={tr(
                                            "Members of the club during a meeting",
                                        )}
                                        fetchPriority="high"
                                    />
                                </figure>
                            </div>
                            <div className="hero-facts">
                                <div className="site-container">
                                    {Facts({})}
                                </div>
                            </div>
                        </section>
                        <section className="site-container site-section home-about">
                            <h2 {...reveal()}>{tr("Who we are")}</h2>
                            <div {...reveal(1)}>
                                <p className="site-lead">
                                    {text(about).summary}
                                </p>
                                <a
                                    className="site-text-link"
                                    href={href("/about")}
                                >
                                    {tr("Mission, values and team")}
                                    <ArrowRight size={16} aria-hidden="true" />
                                </a>
                            </div>
                        </section>
                        <section className="site-band">
                            <div className="site-container site-section">
                                {SectionHead({
                                    title: tr("Our programmes"),
                                    link: href("/programs"),
                                    label: tr("All programmes"),
                                })}
                                <ol className="program-list">
                                    {list("program")
                                        .slice(0, 4)
                                        .map((program, index) => (
                                            <li
                                                key={program.id}
                                                {...reveal(index)}
                                            >
                                                <a
                                                    href={href(
                                                        contentUrl(program),
                                                    )}
                                                >
                                                    <span className="program-number">
                                                        {String(
                                                            index + 1,
                                                        ).padStart(2, "0")}
                                                    </span>
                                                    <h3>
                                                        {text(program).title}
                                                    </h3>
                                                    <p>
                                                        {text(program).summary}
                                                    </p>
                                                </a>
                                            </li>
                                        ))}
                                </ol>
                            </div>
                        </section>
                        <section className="site-container site-section">
                            {SectionHead({
                                title: tr("Upcoming activities"),
                                link: href("/activities"),
                                label: tr("Full agenda"),
                            })}
                            {upcoming.length ? (
                                Agenda({ records: upcoming.slice(0, 4) })
                            ) : (
                                <p className="site-empty">
                                    {tr(
                                        "No activity has been announced yet. New dates are published here and in the member space.",
                                    )}
                                </p>
                            )}
                        </section>
                        {highlights.length > 0 && (
                            <section className="site-container site-section home-highlights">
                                {SectionHead({
                                    title: tr("What the club has done"),
                                })}
                                {Highlights({})}
                            </section>
                        )}
                        {albumPhotos.length > 0 && (
                            <section className="site-band">
                                <div className="site-container site-section">
                                    {SectionHead({
                                        title: tr("Life at the club"),
                                        link: href("/albums"),
                                        label: tr("See the albums"),
                                    })}
                                    <div className="home-mosaic">
                                        {albumPhotos
                                            .slice(0, 3)
                                            .map((p, index) => (
                                                <a
                                                    key={p.id}
                                                    {...reveal(index, "image")}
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
                                            ))}
                                    </div>
                                    <p className="home-mosaic-caption">
                                        {text(albumPhotos[0].album).title}
                                        <span>
                                            {albumPhotos[0].album.photos.length}{" "}
                                            {tr("photos")}
                                        </span>
                                    </p>
                                </div>
                            </section>
                        )}
                        {list("news").length > 0 && (
                            <section className="site-container site-section">
                                {SectionHead({
                                    title: tr("Club news"),
                                    link: href("/news"),
                                    label: tr("All news"),
                                })}
                                {Cards({ records: list("news").slice(0, 3) })}
                            </section>
                        )}
                        {list("achievement").length > 0 && (
                            <section className="site-container site-section">
                                {SectionHead({
                                    title: tr("What the club has achieved"),
                                    link: href("/achievements"),
                                    label: tr("All achievements"),
                                })}
                                {Cards({
                                    records: list("achievement").slice(0, 3),
                                })}
                            </section>
                        )}
                        {Join({})}
                    </>
                )}
                {data && section === "about" && (
                    <>
                        <div className="site-container">
                            {Intro({
                                eyebrow: tr("About"),
                                title: text(about).title,
                                description: text(about).summary,
                            })}
                            <figure
                                className="site-wide-photo"
                                {...reveal(0, "image")}
                            >
                                <img
                                    src={cover(about)}
                                    alt={tr(
                                        "Members of the club during a meeting",
                                    )}
                                />
                            </figure>
                            {Facts({ className: "about-facts" })}
                            <section className="site-section editorial-grid">
                                {list("about-section")
                                    .filter((item) => item.slug !== "team")
                                    .map((item, index) => (
                                        <article
                                            key={item.id}
                                            {...reveal(index)}
                                        >
                                            <span
                                                className="editorial-number"
                                                aria-hidden="true"
                                            >
                                                {String(index + 1).padStart(
                                                    2,
                                                    "0",
                                                )}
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
                                        </article>
                                    ))}
                            </section>
                            {highlights.length > 0 && (
                                <section className="site-section about-highlights">
                                    {SectionHead({
                                        title: tr("What the club has done"),
                                    })}
                                    {Highlights({})}
                                </section>
                            )}
                            <section
                                id="team"
                                className="about-team site-section"
                            >
                                {list("about-section")
                                    .filter((item) => item.slug === "team")
                                    .map((item) => (
                                        <React.Fragment key={item.id}>
                                            {SectionHead({
                                                title: text(item).title,
                                                children: (
                                                    <>
                                                        <p className="site-lead about-section-copy">
                                                            {text(item).summary}
                                                        </p>
                                                        {text(item).body && (
                                                            <p className="about-section-copy">
                                                                {
                                                                    text(item)
                                                                        .body
                                                                }
                                                            </p>
                                                        )}
                                                    </>
                                                ),
                                            })}
                                        </React.Fragment>
                                    ))}
                                <div {...reveal()}>
                                    <TeamCarousel
                                        members={list("team")}
                                        locale={locale}
                                    />
                                </div>
                            </section>
                        </div>
                        {Join({})}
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
                        <>
                            <div className="site-container site-listing">
                                {Intro({
                                    eyebrow: tr(
                                        routes.find((r) => r[0] === section)[1],
                                    ),
                                    title: tr(intros[section][0]),
                                    description: tr(intros[section][1]),
                                })}
                                {section === "activities" && (
                                    <div
                                        className="site-filters"
                                        role="group"
                                        aria-label={tr("Filter activities")}
                                    >
                                        {["All", "Upcoming", "Past"].map(
                                            (key) => (
                                                <button
                                                    key={key}
                                                    aria-pressed={
                                                        filter === key
                                                    }
                                                    onClick={() =>
                                                        setFilter(key)
                                                    }
                                                >
                                                    {tr(key)}
                                                </button>
                                            ),
                                        )}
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
                                            isUpcoming(c) ===
                                                (filter === "Upcoming"),
                                    );
                                    return records.length ? (
                                        Cards({ records: records })
                                    ) : (
                                        <p className="site-empty">
                                            {tr(
                                                {
                                                    activities:
                                                        "No activity has been announced yet. New dates are published here and in the member space.",
                                                    albums: "No albums published yet.",
                                                    news: "News will be shared here soon.",
                                                    achievements:
                                                        "Our achievements will be documented here.",
                                                    programs:
                                                        "Programmes will be listed here soon.",
                                                }[section],
                                            )}
                                        </p>
                                    );
                                })()}
                            </div>
                            {Join({})}
                        </>
                    )}
                {data && record && (
                    <div className="site-container site-detail">
                        {record.kind === "activity" ? (
                            ActivityDetail({ record: record })
                        ) : (
                            <>
                                {Intro({
                                    eyebrow: tr(
                                        routes.find(
                                            (r) => r[0] === section,
                                        )?.[1] || "About",
                                    ),
                                    title: text(record).title,
                                    description: text(record).summary,
                                })}
                                {(record.starts_at || record.location) && (
                                    <p className="site-date">
                                        {record.starts_at &&
                                            displayDate(record.starts_at)}
                                        {record.location && (
                                            <>
                                                <MapPin
                                                    size={16}
                                                    aria-hidden="true"
                                                />
                                                {record.location}
                                            </>
                                        )}
                                    </p>
                                )}
                                {cover(record) && (
                                    <figure
                                        className="site-wide-photo"
                                        {...reveal(0, "image")}
                                    >
                                        <img
                                            src={cover(record)}
                                            alt={text(record).title}
                                        />
                                    </figure>
                                )}
                                <div className="site-prose">
                                    {(text(record).body || "")
                                        .split("\n\n")
                                        .map((part, i) => (
                                            <p key={i}>{part}</p>
                                        ))}
                                </div>
                            </>
                        )}
                        {record.photos.length > 0 && (
                            <div className="site-gallery">
                                {record.photos.map((p, i) => (
                                    <button
                                        key={p.id}
                                        onClick={() => setPhoto(i)}
                                        aria-label={p.captions[locale]}
                                    >
                                        <img
                                            src={p.url}
                                            alt={p.captions[locale]}
                                            loading="lazy"
                                        />
                                    </button>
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
                        <a
                            className="site-text-link back-link"
                            href={href("/" + section)}
                        >
                            {tr("Back to the collection")}
                        </a>
                    </div>
                )}
                {data && section === "contact" && (
                    <div className="site-container">
                        {Intro({
                            eyebrow: tr("Contact"),
                            title: text(page("contact")).title,
                            description: text(page("contact")).summary,
                        })}
                        <section className="contact-grid">
                            <div className="contact-panel" {...reveal(0)}>
                                <h2>{tr("Official contact details")}</h2>
                                {city && (
                                    <p>
                                        <MapPin aria-hidden="true" />
                                        {city}
                                    </p>
                                )}
                                <SocialList socials={profile.socials} />
                                {!data.contact.email &&
                                    !data.contact.phone &&
                                    !data.contact.address?.[locale] &&
                                    !socialLinks(profile.socials).length && (
                                        <p className="muted">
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
                            </div>
                            <div
                                className="contact-panel accent"
                                {...reveal(1)}
                            >
                                <h2>{tr("Already a member?")}</h2>
                                <p>
                                    {tr(
                                        "Use Feedback in your space to reach the administration.",
                                    )}
                                </p>
                                <a
                                    href={href("/space")}
                                    className="site-button white"
                                >
                                    {tr("My space")}
                                </a>
                            </div>
                        </section>
                        {text(page("contact")).body && (
                            <p className="site-prose contact-note">
                                {text(page("contact")).body}
                            </p>
                        )}
                    </div>
                )}
                {data && section === "privacy" && (
                    <div className="site-container">
                        {Intro({
                            eyebrow: tr("Privacy"),
                            title: text(page("privacy")).title,
                            description: text(page("privacy")).summary,
                        })}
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
                        <div className="footer-identity">
                            <a className="footer-brand" href={href("/")}>
                                <img
                                    src="/images/club/club-logo.png"
                                    alt=""
                                    width="48"
                                    height="48"
                                />
                                <span>
                                    {clubName}
                                    <span lang="ar">نادي نخبة الشباب</span>
                                </span>
                            </a>
                            {(city || profile.founded_year) && (
                                <p>
                                    {[
                                        city,
                                        profile.founded_year &&
                                            `${tr("Founded in")} ${profile.founded_year}`,
                                    ]
                                        .filter(Boolean)
                                        .join(" · ")}
                                </p>
                            )}
                            <SocialList
                                socials={profile.socials}
                                showHandle={false}
                                className="footer-social"
                            />
                        </div>
                        <nav aria-label="Footer">
                            {routes.slice(1).map(([path, label]) => (
                                <a key={path} href={href("/" + path)}>
                                    {tr(label)}
                                </a>
                            ))}
                        </nav>
                        <div className="footer-account">
                            <p>
                                {tr(
                                    data?.has_space
                                        ? "Your member space"
                                        : "Already a member?",
                                )}
                            </p>
                            <a
                                className="site-button white"
                                href={href("/space")}
                            >
                                {tr(data?.has_space ? "My space" : "Sign in")}
                            </a>
                        </div>
                    </div>
                    <div className="footer-bottom">
                        <span>
                            © {new Date().getFullYear()} {clubName}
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

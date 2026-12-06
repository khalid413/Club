/** Shared constants and tiny helpers of the public website. */
export const clubName = "Club Élite des Jeunes";

/** [path, label] pairs: the label is an English key translated by siteWords. */
export const routes = [
    ["", "Home"],
    ["about", "About"],
    ["programs", "Programs"],
    ["activities", "Events"],
    ["albums", "Albums"],
    ["news", "News"],
    ["contact", "Contact"],
];

export const localeTags = { fr: "fr-FR", ar: "ar-MA", en: "en-GB" };

export const emptyProfile = {
    city: {},
    founded_year: null,
    members_count: null,
    highlights: [],
    hero: null,
};

/** Content kind shown by each listing section. */
export const listingKinds = {
    programs: "program",
    activities: "activity",
    albums: "album",
    news: "news",
};

export const intros = {
    programs: [
        "Our programmes",
        "Four areas of work. You can join one or several, with no previous experience.",
    ],
    activities: [
        "Club agenda",
        "Upcoming events open to members, and the ones that have already taken place.",
    ],
    albums: [
        "Photo albums",
        "Photos taken during the club’s meetings and events.",
    ],
    news: ["Club news", "Announcements and updates from the club."],
};

export const emptyMessages = {
    activities:
        "No event has been announced yet. New dates are published here and in the member space.",
    albums: "No albums published yet.",
    news: "News will be shared here soon.",
    programs: "Programmes will be listed here soon.",
};

export const prefersReducedMotion = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Props that make an element slide in once it scrolls into view.
 * The index staggers siblings so lists appear one item after another.
 */
export const reveal = (index = 0, kind = "up") => ({
    "data-reveal": kind,
    style: { "--reveal-index": index },
});

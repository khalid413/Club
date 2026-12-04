/**
 * The few website labels the sign-in page and the menu need. The full dictionary in
 * siteWords.js is only loaded with the website manager.
 */
const siteLabels = {
    "View website": ["Voir le site", "زيارة الموقع"],
    "Public website": ["Site public", "الموقع العام"],
    "Manage the club information and the team shown on your public website.": [
        "Gérez les informations du club et l’équipe présentées sur votre site public.",
        "أدر معلومات النادي والفريق المعروضين على موقعك العام.",
    ],
};
export const siteText = (locale, key) =>
    locale === "en" ? key : (siteLabels[key]?.[locale === "ar" ? 1 : 0] ?? key);

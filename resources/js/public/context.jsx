import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react";
import { useLocale } from "../i18n";
import { siteText, contentUrl } from "../siteWords";
import fixedContents from "../siteContent.json";
import { emptyProfile, localeTags, routes, clubName } from "./lib";

const SiteContext = createContext(null);

/** Addresses of the public pages, with an optional slug: /about, /programs/leadership. */
const publicPath =
    /^\/(?:(?:about|programs|activities|albums|news|contact|privacy)(?:\/[a-z0-9-]+)?)?\/?$/;

/** The club's own photos are served as lighter WebP copies of the same name. */
const lightImages = (value) =>
    JSON.parse(
        JSON.stringify(value).replace(
            /(\/images\/club\/[^"]+?)\.(?:jpe?g|png)"/gi,
            '$1.webp"',
        ),
    );

/** The club content: the fixed pages first, then what the administrators published. */
const withFixedContent = (dynamic) =>
    lightImages({
        ...dynamic,
        profile: dynamic.profile || emptyProfile,
        contact: {},
        has_space: Boolean(dynamic.has_space),
        contents: [...fixedContents, ...(dynamic.contents || [])],
    });

/** Everything a public page needs: content, language and formatting helpers. */
export const useSite = () => useContext(SiteContext);

/**
 * Loads the club content once and exposes it, with the helpers that read it
 * in the visitor's language, to every component of the public site.
 */
export function SiteProvider({ children }) {
    const locale = useLocale();
    const [data, setData] = useState(() =>
        withFixedContent(window.__SITE__ ?? { contents: [] }),
    );
    const [path, setPath] = useState(() => location.pathname);
    const [section = "", slug] = path.split("/").filter(Boolean);

    /** Only needed when the server did not embed the data in the page. */
    const load = useCallback(() => {
        fetch("/api/public/site", { headers: { Accept: "application/json" } })
            .then((r) => {
                if (!r.ok) throw Error();
                return r.json();
            })
            .then((dynamic) => setData(withFixedContent(dynamic)))
            .catch(() => {});
    }, []);
    useEffect(() => {
        if (!window.__SITE__) load();
    }, [load]);

    /**
     * Moves between public pages without reloading: the header, the data and the
     * scripts stay, only the page changes. Links to the member space, other
     * sites, new tabs, downloads and in-page anchors keep their normal behaviour.
     */
    useEffect(() => {
        const onClick = (event) => {
            if (
                event.defaultPrevented ||
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
            )
                return;
            const link = event.target.closest?.("a[href]");
            if (!link || link.target || link.hasAttribute("download")) return;
            const url = new URL(link.href, location.href);
            if (
                url.origin !== location.origin ||
                !publicPath.test(url.pathname)
            )
                return;
            if (url.pathname === location.pathname && url.hash) return;
            event.preventDefault();
            if (url.href !== location.href) {
                history.pushState(
                    null,
                    "",
                    url.pathname + url.search + url.hash,
                );
                setPath(url.pathname);
            }
            window.scrollTo({ top: 0, behavior: "instant" });
        };
        const onPopState = () => setPath(location.pathname);
        document.addEventListener("click", onClick);
        window.addEventListener("popstate", onPopState);
        return () => {
            document.removeEventListener("click", onClick);
            window.removeEventListener("popstate", onPopState);
        };
    }, []);

    const value = useMemo(() => {
        const tr = (key) => siteText(locale, key);
        const href = (path) => `${path}?lang=${locale}`;
        const contents = data.contents || [];
        const list = (kind) => {
            const records = contents.filter((c) => c.kind === kind);
            return kind === "activity"
                ? records.sort(
                      (a, b) =>
                          (a.starts_at ? new Date(a.starts_at) : Infinity) -
                          (b.starts_at ? new Date(b.starts_at) : Infinity),
                  )
                : records;
        };
        const page = (name) =>
            contents.find((c) => c.kind === "page" && c.slug === name);
        const text = (record) => record?.translations?.[locale] || {};
        const cover = (record) => record?.cover || record?.photos?.[0]?.url;
        /** Dates without a time ("2026-05-10") are midnight in Morocco. */
        const toDate = (date) =>
            new Date(
                date.includes("T")
                    ? date
                    : date.includes(" ")
                      ? date.replace(" ", "T") + "+01:00"
                      : date + "T00:00:00+01:00",
            );
        const formatDate = (date, options) =>
            toDate(date).toLocaleDateString(localeTags[locale], {
                timeZone: "Africa/Casablanca",
                ...options,
            });
        const displayDate = (date) =>
            formatDate(date, {
                day: "numeric",
                month: "long",
                year: "numeric",
            });
        const displayTime = (date) =>
            toDate(date).toLocaleTimeString(localeTags[locale], {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Africa/Casablanca",
            });
        /** An activity without a date is announced as coming soon, so it is still upcoming. */
        const isUpcoming = (record) =>
            !record.starts_at || new Date(record.starts_at) >= new Date();
        const profile = data.profile || emptyProfile;
        const city = profile.city?.[locale] || profile.city?.fr || "";
        return {
            data,
            locale,
            tr,
            href,
            contents,
            list,
            page,
            text,
            cover,
            toDate,
            formatDate,
            displayDate,
            displayTime,
            isUpcoming,
            profile,
            city,
            section,
            slug,
            path,
            record: slug ? contents.find((c) => contentUrl(c) === path) : null,
            joinLink: data.has_space
                ? href("/space")
                : href("/space") + "&register=1",
            joinLabel: tr(data.has_space ? "My space" : "Join the club"),
            highlights: (profile.highlights || []).filter(
                (item) => item.title?.[locale] || item.title?.fr,
            ),
            groupedNumber: (number) =>
                number.toLocaleString(localeTags[locale]),
            pageTitle: `${tr(section === "privacy" ? "Privacy" : routes.find((r) => r[0] === section)?.[1] || "Home")} · ${clubName}`,
        };
    }, [data, locale, section, slug, path]);

    return (
        <SiteContext.Provider value={value}>{children}</SiteContext.Provider>
    );
}

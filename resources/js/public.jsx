import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { setLanguage } from "./i18n";
import "../css/fonts.css";
import "../css/public.css";
import "../css/home.css";
import { useSiteMotion } from "./motion";
import { SiteProvider, useSite } from "./public/context";
import Header from "./public/components/Header";
import ScrollProgress from "./public/components/ScrollProgress";
import Footer from "./public/components/Footer";
import Home from "./public/pages/Home";
import About from "./public/pages/About";
import Posts from "./public/pages/Posts";
import PostDetail from "./public/pages/PostDetail";
import Programs from "./public/pages/Programs";
import ProgramDetail from "./public/pages/ProgramDetail";
import Activities from "./public/pages/Activities";
import ActivityDetail from "./public/pages/ActivityDetail";
import Albums from "./public/pages/Albums";
import AlbumDetail from "./public/pages/AlbumDetail";
import Contact from "./public/pages/Contact";
import Privacy from "./public/pages/Privacy";

const requestedLanguage = new URLSearchParams(location.search).get("lang");
if (["fr", "ar", "en"].includes(requestedLanguage))
    setLanguage(requestedLanguage);

const postSections = ["news"];

/** Picks the page for the current address. */
function Page() {
    const { section, slug, record } = useSite();
    if (!section) return <Home />;
    if (slug && record?.kind === "program")
        return <ProgramDetail record={record} />;
    if (slug && record?.kind === "album")
        return <AlbumDetail record={record} />;
    if (slug && record?.kind === "activity")
        return <ActivityDetail record={record} />;
    if (slug && postSections.includes(section))
        return record ? <PostDetail record={record} /> : null;
    if (section === "about") return <About />;
    if (section === "programs") return <Programs />;
    if (section === "activities") return <Activities />;
    if (section === "albums") return <Albums />;
    if (postSections.includes(section)) return <Posts />;
    if (section === "contact") return <Contact />;
    if (section === "privacy") return <Privacy />;
    return null;
}

function Website() {
    const { data, locale, section, slug, pageTitle } = useSite();
    useEffect(() => {
        document.title = pageTitle;
        const url = new URL(location.href);
        url.searchParams.set("lang", locale);
        history.replaceState(null, "", url);
    }, [locale, section, slug, pageTitle]);
    useSiteMotion([data, section, slug, locale]);
    return (
        <div className="public-site" id="top">
            <SkipLink />
            <ScrollProgress />
            <Header />
            <main id="main">
                <Page />
            </main>
            <Footer />
        </div>
    );
}

function SkipLink() {
    const { tr } = useSite();
    return (
        <a className="site-skip" href="#main">
            {tr("Skip to content")}
        </a>
    );
}

createRoot(document.getElementById("public-root")).render(
    <SiteProvider>
        <Website />
    </SiteProvider>,
);

/* Register the service worker here too, so visitors who land on the website (not the member space) can install the app. */
if ("serviceWorker" in navigator && import.meta.env.PROD)
    window.addEventListener("load", () =>
        navigator.serviceWorker.register("/sw.js").catch(() => {}),
    );

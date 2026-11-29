import React, { useEffect, useState } from "react";
import { Globe2 } from "lucide-react";
import TeamManager from "./TeamManager";
import { useLocale } from "./i18n";
import { siteText } from "./siteWords";

export default function SiteManager({ api, Modal }) {
    const locale = useLocale(),
        tr = (key) => siteText(locale, key);
    const [data, setData] = useState({ contents: [] }),
        [error, setError] = useState("");
    async function load() {
        const next = await api("admin/site");
        setData(next);
        return next;
    }
    useEffect(() => {
        load().catch((e) => setError(e.message));
    }, []);
    return (
        <div className="site-manager">
            <div className="community-actions site-manager-toolbar">
                <a
                    className="button secondary"
                    href={"/?lang=" + locale}
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    <Globe2 size={17} />
                    {tr("View website")}
                </a>
            </div>
            <p className="muted">
                {tr(
                    "The public pages have a fixed design. Manage team profiles here and public activities in Events.",
                )}
            </p>
            {error && (
                <p className="error" role="alert">
                    {error}
                </p>
            )}
            <TeamManager {...{ api, data, load, Modal }} />
        </div>
    );
}

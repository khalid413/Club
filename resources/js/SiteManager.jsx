import React, { useEffect, useState } from "react";
import { Building2, UsersRound } from "lucide-react";
import TeamManager from "./TeamManager";
import ClubProfileEditor from "./ClubProfileEditor";
import { useLocale } from "./i18n";
import { siteText } from "./siteWords";
import "../css/site-admin.css";

export default function SiteManager({ api, Modal }) {
    const locale = useLocale(),
        tr = (key) => siteText(locale, key);
    const [data, setData] = useState({ contents: [], profile: null }),
        [loaded, setLoaded] = useState(false),
        [error, setError] = useState("");
    async function load() {
        const next = await api("admin/site");
        setData(next);
        setLoaded(true);
        return next;
    }
    useEffect(() => {
        load().catch((e) => setError(e.message));
    }, []);
    const team = data.contents.filter((c) => c.kind === "team");
    const published = team.filter((member) => member.published).length;
    const highlights = data.profile?.highlights?.length || 0;
    return (
        <div className="site-manager">
            <nav
                className="site-admin-jump"
                aria-label={tr("Website sections")}
            >
                <a href="#club-profile">
                    <Building2 size={18} aria-hidden="true" />
                    <span>
                        <strong>{tr("Club information")}</strong>
                        <small>
                            {highlights}{" "}
                            {tr(highlights === 1 ? "highlight" : "highlights")}
                        </small>
                    </span>
                </a>
                <a href="#team-members">
                    <UsersRound size={18} aria-hidden="true" />
                    <span>
                        <strong>{tr("Team members")}</strong>
                        <small>
                            {published} / {team.length} {tr("published")}
                        </small>
                    </span>
                </a>
                <p>
                    {tr(
                        "Pages and photos have a fixed design. Public activities come from Events.",
                    )}
                </p>
            </nav>
            {error && (
                <p className="error" role="alert">
                    {error}
                </p>
            )}
            {loaded && (
                <ClubProfileEditor
                    api={api}
                    profile={data.profile}
                    activeMembers={data.active_members}
                    onSaved={(profile) => setData({ ...data, profile })}
                />
            )}
            <TeamManager {...{ api, data, load, Modal }} />
        </div>
    );
}

import React, { useEffect, useState } from "react";
import {
    Building2,
    CalendarDays,
    Clapperboard,
    History,
    Images,
    LayoutGrid,
    Newspaper,
    UsersRound,
} from "lucide-react";
import TeamManager from "./TeamManager";
import ClubProfileEditor from "./ClubProfileEditor";
import ContentManager from "./ContentManager";
import HeroEditor from "./HeroEditor";
import PublicEvents from "./PublicEvents";
import { useLocale } from "./i18n";
import { siteText } from "./siteWords";
import "../css/site-admin.css";

/** The tabs of the website manager and the kind of content each one edits. */
const tabs = [
    ["general", "Club and team", Building2],
    ["hero", "Home hero", Clapperboard],
    ["highlights", "What the club has done", History],
    ["program", "Programmes", LayoutGrid],
    ["album", "Albums", Images],
    ["news", "News", Newspaper],
    ["events", "Events", CalendarDays],
];

export default function SiteManager({ api, Modal }) {
    const locale = useLocale(),
        tr = (key) => siteText(locale, key);
    const [data, setData] = useState({ contents: [], profile: null }),
        [loaded, setLoaded] = useState(false),
        [error, setError] = useState(""),
        [tab, setTab] = useState("general");
    async function load() {
        const next = await api("admin/site");
        setData(next);
        setLoaded(true);
        return next;
    }
    useEffect(() => {
        load().catch((e) => setError(e.message));
    }, []);
    const [events, setEvents] = useState(null);
    useEffect(() => {
        api("events")
            .then((list) =>
                setEvents(list.filter((e) => !e.recipients?.length)),
            )
            .catch(() => setEvents([]));
    }, []);
    const count = (kind) =>
        kind === "events"
            ? (events?.length ?? 0)
            : data.contents.filter((c) => c.kind === kind).length;
    const team = data.contents.filter((c) => c.kind === "team");
    const published = team.filter((member) => member.published).length;
    const unanswered = data.contents.reduce(
        (total, c) => total + (c.comments_unanswered || 0),
        0,
    );
    const badge = (kind) =>
        kind === "highlights"
            ? `${data.profile?.highlights?.length ?? 0} / 6`
            : kind === "hero"
              ? tr(
                    data.profile?.hero
                        ? data.profile.hero.type === "video"
                            ? "Video"
                            : "Photo"
                        : "Default",
                )
              : kind === "general"
                ? `${published} / ${team.length} ${tr("published")}`
                : kind === "news" && unanswered
                  ? `${count(kind)} · ${unanswered} ${tr("awaiting a reply")}`
                  : String(count(kind));
    return (
        <div className="site-manager">
            <div
                className="site-admin-tabs"
                role="tablist"
                aria-label={tr("Website sections")}
            >
                {tabs.map(([key, label, Icon]) => (
                    <button
                        key={key}
                        role="tab"
                        id={"site-tab-" + key}
                        aria-selected={tab === key}
                        aria-controls={"site-panel-" + key}
                        onClick={() => setTab(key)}
                    >
                        <Icon size={18} aria-hidden="true" />
                        <span>
                            <strong>{tr(label)}</strong>
                            <small>{loaded ? badge(key) : ""}</small>
                        </span>
                    </button>
                ))}
            </div>
            <p className="site-admin-tabs-note">
                {tr(
                    "Pages and photos have a fixed design. Public events come from the Events page.",
                )}
            </p>
            {error && (
                <p className="error" role="alert">
                    {error}
                </p>
            )}
            <div
                role="tabpanel"
                id={"site-panel-" + tab}
                aria-labelledby={"site-tab-" + tab}
            >
                {tab === "general" && (
                    <>
                        {loaded && (
                            <ClubProfileEditor
                                api={api}
                                profile={data.profile}
                                activeMembers={data.active_members}
                                onSaved={(profile) =>
                                    setData({ ...data, profile })
                                }
                            />
                        )}
                        <TeamManager {...{ api, data, load, Modal }} />
                    </>
                )}
                {tab === "hero" && loaded && (
                    <>
                        <HeroEditor
                            api={api}
                            hero={data.profile?.hero}
                            onSaved={(hero) =>
                                setData({
                                    ...data,
                                    profile: { ...data.profile, hero },
                                })
                            }
                        />
                        <HeroEditor
                            mobile
                            api={api}
                            hero={data.profile?.hero_mobile}
                            onSaved={(hero_mobile) =>
                                setData({
                                    ...data,
                                    profile: { ...data.profile, hero_mobile },
                                })
                            }
                        />
                    </>
                )}
                {tab === "highlights" && loaded && (
                    <ClubProfileEditor
                        part="highlights"
                        api={api}
                        profile={data.profile}
                        activeMembers={data.active_members}
                        onSaved={(profile) => setData({ ...data, profile })}
                    />
                )}
                {tab === "events" && <PublicEvents events={events} />}
                {tab !== "general" &&
                    tab !== "events" &&
                    tab !== "hero" &&
                    tab !== "highlights" &&
                    loaded && (
                        <ContentManager
                            key={tab}
                            kind={tab}
                            {...{ api, data, load, Modal }}
                        />
                    )}
            </div>
        </div>
    );
}

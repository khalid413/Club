import React, { useCallback, useState } from "react";
import { Users } from "lucide-react";
import { TeamDialog } from "../../TeamCarousel";
import { useSite } from "../context";
import { reveal } from "../lib";

/** The people coordinating an event: round photos that open their details when tapped. */
export default function EventCoordinators({ coordinators = [] }) {
    const { tr, locale } = useSite();
    const [open, setOpen] = useState(null);
    const closeDialog = useCallback(() => setOpen(null), []);
    if (!coordinators.length) return null;
    return (
        <section className="site-container event-coordinators">
            <h2 {...reveal()}>{tr("Coordinators")}</h2>
            <p className="event-coordinators-hint">
                {tr("Tap a photo to see the details.")}
            </p>
            <ul>
                {coordinators.map((coordinator, index) => {
                    const text =
                        coordinator.translations[locale] ||
                        coordinator.translations.fr ||
                        {};
                    return (
                        <li key={coordinator.id} {...reveal(index % 4)}>
                            <button
                                type="button"
                                aria-haspopup="dialog"
                                onClick={() => setOpen(coordinator)}
                            >
                                <span className="coordinator-avatar">
                                    {coordinator.cover ? (
                                        <img
                                            src={coordinator.cover}
                                            alt=""
                                            width="132"
                                            height="132"
                                            loading="lazy"
                                        />
                                    ) : (
                                        <Users size={44} aria-hidden="true" />
                                    )}
                                </span>
                                <span className="coordinator-name">
                                    {text.title}
                                </span>
                                {text.summary && (
                                    <span className="coordinator-role">
                                        {text.summary}
                                    </span>
                                )}
                            </button>
                        </li>
                    );
                })}
            </ul>
            {open && (
                <TeamDialog
                    member={open}
                    locale={locale}
                    onClose={closeDialog}
                    tr={tr}
                />
            )}
        </section>
    );
}

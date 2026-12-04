import React from "react";
import "../css/skeleton.css";
import { t } from "./i18n";

const Rows = ({ count, avatar = true }) =>
    Array.from({ length: count }, (_, index) => (
        <div className="skeleton-row" key={index}>
            {avatar && <span className="skeleton-block skeleton-avatar" />}
            <span className="skeleton-lines">
                <span
                    className="skeleton-block"
                    style={{ width: `${55 + ((index * 17) % 30)}%` }}
                />
                <span
                    className="skeleton-block skeleton-thin"
                    style={{ width: `${30 + ((index * 23) % 30)}%` }}
                />
            </span>
            <span className="skeleton-block skeleton-pill" />
        </div>
    ));

/**
 * Grey placeholder shapes shown while a page's data first arrives, so the screen keeps its
 * layout instead of jumping when the content shows up.
 */
export default function Skeleton({ stats = false, rows = 6, avatar = true }) {
    return (
        <div className="skeleton" role="status" aria-busy="true">
            <span className="skeleton-label">{t("Loading…")}</span>
            {stats && (
                <div className="skeleton-stats" aria-hidden="true">
                    {[0, 1, 2, 3].map((item) => (
                        <div className="skeleton-card" key={item}>
                            <span
                                className="skeleton-block skeleton-thin"
                                style={{ width: "50%" }}
                            />
                            <span className="skeleton-block skeleton-big" />
                        </div>
                    ))}
                </div>
            )}
            <div className="skeleton-panel" aria-hidden="true">
                <Rows count={rows} avatar={avatar} />
            </div>
        </div>
    );
}

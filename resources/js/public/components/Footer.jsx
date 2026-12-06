import React from "react";
import { SocialList } from "../../SocialLinks";
import { useSite } from "../context";
import { clubName, routes } from "../lib";

/** Site footer with identity, links and the member-space entry. */
export default function Footer() {
    const { tr, href, city, profile, data } = useSite();
    return (
        <footer className="site-footer">
            <div className="site-container">
                <div className="footer-main">
                    <div className="footer-identity">
                        <a className="footer-brand" href={href("/")}>
                            <img
                                src="/images/club/club-logo.webp"
                                alt=""
                                loading="lazy"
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
                                data.has_space
                                    ? "Your member space"
                                    : "Already a member?",
                            )}
                        </p>
                        <a className="site-button white" href={href("/space")}>
                            {tr(data.has_space ? "My space" : "Sign in")}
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
    );
}

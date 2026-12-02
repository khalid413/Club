import React from "react";
import { ArrowUpRight, ExternalLink, MapPin } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Icon, socialLinks } from "../../SocialLinks";
import { useSite } from "../context";
import { clubName, reveal } from "../lib";
import SplitHeading from "../components/SplitHeading";
import Join from "../components/Join";

/**
 * Contact page: a navy hero with one large tile per network (with a QR code to
 * scan on wide screens), then where to find the club and the member-space shortcut.
 */
export default function Contact() {
    const { tr, href, text, page, profile, city, locale } = useSite();
    const address = profile.address?.[locale] || profile.address?.fr || "";
    const note = page("contact");
    const networks = socialLinks(profile.socials);
    return (
        <>
            <section className="page-hero contact-hero">
                <div className="site-container page-hero-inner">
                    <p className="site-crumbs" {...reveal(0)}>
                        <a href={href("/")}>{clubName}</a>
                        <span aria-hidden="true">/</span>
                        <span>{tr("Contact")}</span>
                    </p>
                    <SplitHeading as="h1">{text(note).title}</SplitHeading>
                    <p className="site-lead" {...reveal(1)}>
                        {text(note).summary}
                    </p>
                </div>
                <div className="site-container">
                    {networks.length ? (
                        <ul className="contact-tiles" {...reveal(2)}>
                            {networks.map((network) => (
                                <li key={network.key}>
                                    <a
                                        className={
                                            "contact-tile is-" + network.key
                                        }
                                        href={network.href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <span className="contact-tile-icon">
                                            <Icon name={network.key} />
                                        </span>
                                        <span className="contact-tile-copy">
                                            <strong>{network.name}</strong>
                                            <span dir="ltr">
                                                {network.handle}
                                            </span>
                                        </span>
                                        <ArrowUpRight
                                            className="contact-tile-arrow"
                                            size={22}
                                            aria-hidden="true"
                                        />
                                        <span
                                            className="contact-tile-qr"
                                            aria-hidden="true"
                                        >
                                            <QRCodeSVG
                                                value={network.href}
                                                size={96}
                                                level="M"
                                                marginSize={1}
                                            />
                                            <small>{tr("Scan to open")}</small>
                                        </span>
                                    </a>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="posts-empty" {...reveal(2)}>
                            {tr("Contact details are being confirmed.")}
                        </p>
                    )}
                </div>
            </section>
            <section className="site-container contact-info">
                <div className="contact-card" {...reveal(0)}>
                    <h2>
                        {city
                            ? `${tr("Come see us in")} ${city}`
                            : tr("Come see us")}
                    </h2>
                    {address && (
                        <p className="contact-city">
                            <MapPin size={22} aria-hidden="true" />
                            {address}
                        </p>
                    )}
                    {!address && !profile.map_url && text(note).body && (
                        <p>{text(note).body}</p>
                    )}
                    {profile.map_url && (
                        <a
                            className="site-button"
                            href={profile.map_url}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            {tr("View on the map")}
                            <ExternalLink size={18} aria-hidden="true" />
                        </a>
                    )}
                </div>
                <div className="contact-card is-accent" {...reveal(1)}>
                    <h2>{tr("Already a member?")}</h2>
                    <p>
                        {tr(
                            "Use Feedback in your space to reach the administration.",
                        )}
                    </p>
                    <a href={href("/space")} className="site-button white">
                        {tr("My space")}
                    </a>
                </div>
            </section>
            <Join />
        </>
    );
}

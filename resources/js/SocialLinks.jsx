import React from "react";
import { QRCodeSVG } from "qrcode.react";

const icons = {
    whatsapp: (
        <>
            <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
            <path
                d="M9.6 8.4c.3-.5.9-.5 1.2 0l.6 1.1c.2.4.1.8-.2 1.1l-.4.4a5.5 5.5 0 0 0 2.3 2.3l.4-.4c.3-.3.7-.4 1.1-.2l1.1.6c.5.3.5.9 0 1.2-.6.4-1.4.6-2.1.4a7.5 7.5 0 0 1-4.3-4.3c-.2-.7 0-1.5.3-2.2Z"
                fill="currentColor"
                stroke="none"
            />
        </>
    ),
    instagram: (
        <>
            <rect x="2" y="2" width="20" height="20" rx="5" />
            <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
            <path d="M17.5 6.5h.01" />
        </>
    ),
    facebook: (
        <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    ),
};

export function Icon({ name }) {
    return (
        <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {icons[name]}
        </svg>
    );
}

/** 212788726159 → 07 88 72 61 59, the way the number is written in Morocco. */
const localPhone = (number) => {
    const local =
        number.startsWith("212") && number.length === 12
            ? "0" + number.slice(3)
            : number;
    return local.replace(/(\d{2})(?=\d)/g, "$1 ").trim();
};

/**
 * The club's networks with their link, the label shown to visitors and a short handle.
 *
 * @returns {{ key: string, name: string, href: string, handle: string }[]}
 */
export function socialLinks(socials = {}) {
    return [
        socials.whatsapp && {
            key: "whatsapp",
            name: "WhatsApp",
            href: `https://wa.me/${socials.whatsapp}`,
            handle: localPhone(socials.whatsapp),
        },
        socials.instagram && {
            key: "instagram",
            name: "Instagram",
            href: socials.instagram,
            handle:
                "@" +
                (new URL(socials.instagram).pathname
                    .split("/")
                    .filter(Boolean)[0] || "instagram"),
        },
        socials.facebook && {
            key: "facebook",
            name: "Facebook",
            href: socials.facebook,
            handle: "Club Élite des Jeunes",
        },
    ].filter(Boolean);
}

/**
 * Fixed bar on the side of the page. Hovering an icon shows a QR code to scan with a phone;
 * clicking opens the network in a new tab.
 */
export function SocialBar({ socials, tr, className = "" }) {
    const links = socialLinks(socials);
    if (!links.length) return null;
    return (
        <nav
            className={"social-bar " + className}
            aria-label={tr("Follow the club")}
        >
            {links.map((link) => (
                <a
                    key={link.key}
                    className={"social-link is-" + link.key}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${link.name} · ${link.handle}`}
                >
                    <Icon name={link.key} />
                    <span className="social-card" aria-hidden="true">
                        <QRCodeSVG
                            value={link.href}
                            size={120}
                            level="M"
                            marginSize={1}
                        />
                        <strong>{link.name}</strong>
                        <span dir="ltr">{link.handle}</span>
                        <small>{tr("Scan to open")}</small>
                    </span>
                </a>
            ))}
        </nav>
    );
}

/** The same links as a list, for the Contact page and the footer. */
export function SocialList({ socials, className = "", showHandle = true }) {
    return (
        <ul className={"social-list " + className}>
            {socialLinks(socials).map((link) => (
                <li key={link.key}>
                    <a
                        className={"is-" + link.key}
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={showHandle ? undefined : link.name}
                    >
                        <Icon name={link.key} />
                        {showHandle && (
                            <span>
                                <strong>{link.name}</strong>
                                <small dir="ltr">{link.handle}</small>
                            </span>
                        )}
                    </a>
                </li>
            ))}
        </ul>
    );
}

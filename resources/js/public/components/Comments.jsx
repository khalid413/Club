import React, { useEffect, useState } from "react";
import { MessageCircle, Reply } from "lucide-react";
import { useSite } from "../context";

/** Reads the CSRF token the page was served with. */
const csrf = () =>
    document.querySelector('meta[name="csrf-token"]')?.content ?? "";

/**
 * Comments under a news article. Everyone can read them and the club's replies;
 * writing needs a member account, and the comment is published under the member's name.
 *
 * @param {{ slug: string }} props Address of the news article.
 */
export default function Comments({ slug }) {
    const { tr, href, data, joinLink, joinLabel, locale } = useSite();
    const [comments, setComments] = useState(null);
    const [message, setMessage] = useState("");
    const [status, setStatus] = useState({ kind: "idle", text: "" });
    const address = `/api/public/news/${slug}/comments`;

    useEffect(() => {
        let current = true;
        setComments(null);
        fetch(address, { headers: { Accept: "application/json" } })
            .then((response) =>
                response.ok ? response.json() : Promise.reject(),
            )
            .then((result) => current && setComments(result.comments))
            .catch(() => current && setComments([]));
        return () => {
            current = false;
        };
    }, [address]);

    async function submit(event) {
        event.preventDefault();
        if (status.kind === "sending") return;
        if (message.trim().length < 3) {
            setStatus({
                kind: "error",
                text: tr("Please write your comment."),
            });
            return;
        }
        setStatus({ kind: "sending", text: "" });
        try {
            const response = await fetch(address, {
                method: "POST",
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json",
                    "X-CSRF-TOKEN": csrf(),
                },
                body: JSON.stringify({ message }),
            });
            if (response.status === 429) {
                setStatus({
                    kind: "error",
                    text: tr(
                        "You are sending comments too quickly. Please wait a minute.",
                    ),
                });
                return;
            }
            if (!response.ok) throw Error();
            const result = await response.json();
            if (result.comment)
                setComments((list) => [...(list ?? []), result.comment]);
            setMessage("");
            setStatus({
                kind: "sent",
                text: tr("Your comment is published. Thank you!"),
            });
        } catch {
            setStatus({
                kind: "error",
                text: tr("Your comment could not be sent. Please try again."),
            });
        }
    }

    const formatDate = (date) =>
        new Date(date).toLocaleDateString(
            { fr: "fr-FR", ar: "ar-MA", en: "en-GB" }[locale],
            { day: "numeric", month: "long", year: "numeric" },
        );

    return (
        <section
            id="comments"
            className="site-container post-comments"
            aria-labelledby="comments-title"
        >
            <h2 id="comments-title">
                <MessageCircle size={26} aria-hidden="true" />
                {tr("Comments")}
                {comments?.length > 0 && <span>{comments.length}</span>}
            </h2>
            {comments?.length === 0 && (
                <p className="post-comments-empty">
                    {tr("Be the first to comment.")}
                </p>
            )}
            <ul className="comment-list">
                {(comments ?? []).map((comment) => (
                    <li key={comment.id} className="comment">
                        <header>
                            <strong>{comment.name}</strong>
                            <time dateTime={comment.created_at}>
                                {formatDate(comment.created_at)}
                            </time>
                        </header>
                        <p dir="auto">{comment.message}</p>
                        {comment.reply && (
                            <div className="comment-reply">
                                <strong>
                                    <Reply size={15} aria-hidden="true" />
                                    {tr("Reply from the club")}
                                </strong>
                                <p dir="auto">{comment.reply}</p>
                            </div>
                        )}
                    </li>
                ))}
            </ul>
            {data.has_space ? (
                <form className="comment-form" onSubmit={submit} noValidate>
                    <h3>{tr("Leave a comment")}</h3>
                    <label>
                        {tr("Your comment")}
                        <textarea
                            rows={4}
                            maxLength={1500}
                            value={message}
                            onChange={(event) => setMessage(event.target.value)}
                        />
                    </label>
                    <p className="comment-note">
                        {tr(
                            "Your comment is published under your member name.",
                        )}
                    </p>
                    <button
                        className="site-button"
                        disabled={status.kind === "sending"}
                    >
                        {tr("Post comment")}
                    </button>
                    {status.text && (
                        <p
                            className={"comment-status is-" + status.kind}
                            role={status.kind === "error" ? "alert" : "status"}
                        >
                            {status.text}
                        </p>
                    )}
                </form>
            ) : (
                <div className="comment-form comment-join">
                    <h3>{tr("Leave a comment")}</h3>
                    <p>
                        {tr(
                            "Only members can comment. Sign in or join the club.",
                        )}
                    </p>
                    <div className="comment-join-actions">
                        <a className="site-button" href={href("/space")}>
                            {tr("Sign in")}
                        </a>
                        <a className="site-text-link" href={joinLink}>
                            {joinLabel}
                        </a>
                    </div>
                </div>
            )}
        </section>
    );
}

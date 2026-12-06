import React, { useEffect, useRef, useState } from "react";
import {
    ArrowLeft,
    ArrowRight,
    Check,
    CheckCircle2,
    Copy,
    Globe2,
    Lock,
    Mail,
    Pencil,
    Phone,
    ShieldCheck,
    TriangleAlert,
} from "lucide-react";
import "../css/auth-flow.css";
import { t, useLocale, LanguageSwitcher } from "./i18n";
import { useAuthMotion } from "./authMotion";
import { siteText } from "./siteLabels";
import Avatar from "./Avatar";
import PasswordInput from "./PasswordInput";
import PhotoUpload from "./PhotoUpload";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const phonePattern = /^\+?[0-9]{8,15}$/;
const compactPhone = (value) => value.replace(/[\s.\-()]/g, "");
const reducedMotion = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches;
const registerSteps = ["Your photo", "Your details", "Review"];

/**
 * Sign-in and membership request, one question at a time.
 * Signing in asks for the email or phone first, then the password; a request is sent in
 * three steps (photo and name, contact details, review). The photo is required.
 */
export default function Auth({ onLogin, api, Brand, TicketCard }) {
    const authLocale = useLocale();
    const [register, setRegister] = useState(
        () => new URLSearchParams(location.search).get("register") === "1",
    );
    const [ticket, setTicket] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("gather-pending-ticket"));
        } catch {
            return null;
        }
    });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [shake, setShake] = useState(0);
    const [shaking, setShaking] = useState(false);
    const [step, setStep] = useState(0);
    const [login, setLogin] = useState("");
    const [capsLock, setCapsLock] = useState(false);
    const [welcome, setWelcome] = useState(null);
    const [approved, setApproved] = useState(false);
    const [credentials, setCredentials] = useState(null);
    const [copied, setCopied] = useState(false);
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [preview, setPreview] = useState(null);
    const form = useRef(null);
    const { scope, leave } = useAuthMotion(`${register}-${Boolean(ticket)}`);

    const loginIsEmail = login.includes("@");
    const loginValid = loginIsEmail
        ? emailPattern.test(login.trim())
        : phonePattern.test(compactPhone(login));
    const emailValid = emailPattern.test(email.trim());
    const phoneValid = phonePattern.test(compactPhone(phone));

    /* While the request waits, ask the server now and then whether it was approved. */
    useEffect(() => {
        if (!ticket || approved) return;
        let live = true;
        const check = () =>
            api("ticket-status", {
                method: "POST",
                body: {
                    token: ticket.token,
                    claim: localStorage.getItem("gather-pending-claim"),
                },
            })
                .then((data) => {
                    if (!live) return;
                    if (data.status === "active") {
                        if (data.password) {
                            setCredentials({
                                email: data.email,
                                password: data.password,
                            });
                            localStorage.removeItem("gather-pending-claim");
                        }
                        setApproved(true);
                    }
                    if (data.status === "gone") {
                        localStorage.removeItem("gather-pending-ticket");
                        setTicket(null);
                    }
                })
                .catch(() => {});
        check();
        const timer = setInterval(check, 8000);
        document.addEventListener("visibilitychange", check);
        return () => {
            live = false;
            clearInterval(timer);
            document.removeEventListener("visibilitychange", check);
        };
    }, [ticket, approved]);

    /* The password is shown once: warn before the page is closed while it is still on screen. */
    useEffect(() => {
        if (!credentials || welcome) return;
        const warn = (event) => event.preventDefault();
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [credentials, welcome]);

    /* Each step starts with its first field ready to type in. */
    useEffect(() => {
        const field = form.current?.querySelector(
            register
                ? ['input[name="name"]', 'input[name="email"]', null][step]
                : ['input[name="login"]', 'input[name="password"]'][step],
        );
        if (field && !reducedMotion()) field.focus({ preventScroll: true });
    }, [step, register, ticket]);

    /* The review step shows the chosen photo on the membership card. */
    useEffect(() => {
        if (!register || step !== 2) return;
        const file = form.current?.elements.photo?.files?.[0];
        if (!file) return;
        const url = URL.createObjectURL(file);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [register, step]);

    const fail = (message) => {
        setError(message);
        setShake((value) => value + 1);
        setShaking(true);
    };

    function validateStep() {
        if (register) {
            if (step === 0) {
                if (!form.current.elements.photo.files?.length)
                    return t("Add your photo to continue.");
                if (fullName.trim().length < 2)
                    return t("Enter your full name.");
            }
            if (step === 1) {
                if (!emailValid) return t("Enter a valid email address.");
                if (!phoneValid)
                    return t(
                        "Enter a valid phone number, for example +212600000000.",
                    );
            }
        } else if (step === 0 && !loginValid) {
            return t("Enter a valid email address or phone number.");
        }
        return "";
    }

    function next() {
        const problem = validateStep();
        if (problem) return fail(problem);
        setError("");
        setStep((value) => value + 1);
    }

    function back() {
        setError("");
        setStep((value) => Math.max(0, value - 1));
    }

    /* From the approval screen: sign in with the details just received, no typing. */
    async function signInNow() {
        if (busy) return;
        setBusy(true);
        try {
            const data = await api("login", {
                method: "POST",
                body: {
                    login: credentials.email,
                    password: credentials.password,
                },
            });
            localStorage.removeItem("gather-pending-ticket");
            setWelcome(data.user);
            setTimeout(() => onLogin(data), reducedMotion() ? 0 : 1300);
        } catch {
            leave(() => {
                localStorage.removeItem("gather-pending-ticket");
                setLogin(credentials.email);
                setApproved(false);
                setTicket(null);
                setRegister(false);
                setStep(1);
            });
        } finally {
            setBusy(false);
        }
    }

    function switchMode() {
        leave(() => {
            setRegister(!register);
            setStep(0);
            setError("");
        });
    }

    async function submit(event) {
        event.preventDefault();
        if (busy) return;
        const lastStep = register ? 2 : 1;
        if (step < lastStep) return next();
        setBusy(true);
        setError("");
        try {
            if (register) {
                const body = new FormData(form.current);
                body.set("phone", compactPhone(phone));
                body.set("email", email.trim());
                const data = await api("register", { method: "POST", body });
                setTicket(data.ticket);
                localStorage.setItem(
                    "gather-pending-ticket",
                    JSON.stringify(data.ticket),
                );
                localStorage.setItem("gather-pending-claim", data.claim);
            } else {
                const data = await api("login", {
                    method: "POST",
                    body: {
                        login: loginIsEmail
                            ? login.trim()
                            : compactPhone(login),
                        password: form.current.elements.password.value,
                    },
                });
                localStorage.removeItem("gather-pending-ticket");
                setWelcome(data.user);
                setTimeout(() => onLogin(data), reducedMotion() ? 0 : 1300);
            }
        } catch (problem) {
            const message = problem.message;
            if (register) {
                if (
                    message.includes(t("Profile photo")) ||
                    message.includes(t("Full name"))
                )
                    setStep(0);
                else if (
                    message.includes(t("Email address")) ||
                    message.includes(t("Phone number"))
                )
                    setStep(1);
            }
            fail(message);
        } finally {
            setBusy(false);
        }
    }

    const lastStep = register ? 2 : 1;
    const title = register ? t("Request a membership") : t("Sign in");
    const description = register
        ? t(
              [
                  "Start with a photo and your name. Everything else takes a minute.",
                  "How can the club reach you?",
                  "Check everything, then send your request. An administrator will review it.",
              ][step],
          )
        : t(
              step === 0
                  ? "Use the email or phone number and the password given by the club."
                  : "Enter your password to continue.",
          );

    return (
        <div
            className={`auth-page${register && !ticket ? " auth-register" : ""}${register ? " is-flow-register" : " is-flow-login"}`}
        >
            <div className="auth-language">
                <LanguageSwitcher />
                <div className="auth-site-link">
                    <a
                        href={"/?lang=" + authLocale}
                        onClick={(event) => {
                            if (
                                event.metaKey ||
                                event.ctrlKey ||
                                event.shiftKey
                            )
                                return;
                            event.preventDefault();
                            const target = event.currentTarget.href;
                            leave(() => location.assign(target));
                        }}
                    >
                        <Globe2 size={16} aria-hidden="true" />
                        {siteText(authLocale, "View website")}
                    </a>
                </div>
            </div>
            <div className="auth-story">
                <span className="story-orb orb-one" aria-hidden="true" />
                <span className="story-orb orb-two" aria-hidden="true" />
                <span className="story-orb orb-three" aria-hidden="true" />
                <Brand />
                <div className="story-content">
                    <h1>{t("Member space")}</h1>
                    <p>
                        {t(
                            "Sign in to show your pass, book events and follow your stars. New members send a request that an administrator approves.",
                        )}
                    </p>
                    <ul className="story-points">
                        <li>
                            <Check size={15} aria-hidden="true" />
                            {t("Your pass in your pocket")}
                        </li>
                        <li>
                            <Check size={15} aria-hidden="true" />
                            {t("Events, stars and news in one place")}
                        </li>
                        <li>
                            <Check size={15} aria-hidden="true" />
                            {t("Approved by a real person")}
                        </li>
                    </ul>
                </div>
            </div>
            <main className="auth-form-side" ref={scope}>
                <div className="mobile-brand">
                    <Brand />
                </div>
                <div className="auth-form-wrap">
                    {ticket ? (
                        <>
                            <div className="sent-mark" aria-hidden="true">
                                <CheckCircle2 size={34} />
                            </div>
                            <h1 className="sent-title">
                                {approved
                                    ? t("Welcome! Your request is approved")
                                    : t("Request sent")}
                            </h1>
                            {approved && !credentials && (
                                <p className="approved-note" role="status">
                                    {t(
                                        "Your account is active. Check your email for your password, then sign in.",
                                    )}
                                </p>
                            )}
                            {credentials ? (
                                <div className="credentials-card">
                                    <dl>
                                        <div>
                                            <dt>{t("Email")}</dt>
                                            <dd dir="ltr">
                                                {credentials.email}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt>{t("Temporary password")}</dt>
                                            <dd
                                                dir="ltr"
                                                className="credentials-password"
                                            >
                                                {credentials.password}
                                            </dd>
                                        </div>
                                    </dl>
                                    <button
                                        type="button"
                                        className="button secondary full"
                                        onClick={async () => {
                                            try {
                                                await navigator.clipboard.writeText(
                                                    credentials.email +
                                                        "\n" +
                                                        credentials.password,
                                                );
                                                setCopied(true);
                                                setTimeout(
                                                    () => setCopied(false),
                                                    2500,
                                                );
                                            } catch {
                                                setCopied(false);
                                            }
                                        }}
                                    >
                                        {copied ? (
                                            <Check size={16} />
                                        ) : (
                                            <Copy size={16} />
                                        )}{" "}
                                        {copied
                                            ? t("Copied")
                                            : t("Copy login and password")}
                                    </button>
                                    <p className="credentials-hint">
                                        {t(
                                            "Shown once, only on this device. You can change the password after signing in.",
                                        )}
                                    </p>
                                </div>
                            ) : (
                                <TicketCard
                                    ticket={ticket}
                                    pending={!approved}
                                />
                            )}
                            <button
                                className={
                                    approved
                                        ? "button primary full"
                                        : "text-button full"
                                }
                                disabled={busy}
                                onClick={() =>
                                    credentials
                                        ? signInNow()
                                        : leave(() => {
                                              if (approved) {
                                                  localStorage.removeItem(
                                                      "gather-pending-ticket",
                                                  );
                                                  setLogin(ticket.email);
                                                  setApproved(false);
                                              }
                                              setTicket(null);
                                              setRegister(false);
                                              setStep(approved ? 1 : 0);
                                          })
                                }
                            >
                                {approved
                                    ? t("Sign in")
                                    : t("Already activated? Sign in")}{" "}
                                <ArrowRight size={16} />
                            </button>
                            <button
                                className="text-button full"
                                onClick={() => {
                                    localStorage.removeItem(
                                        "gather-pending-ticket",
                                    );
                                    setTicket(null);
                                    setRegister(true);
                                    setStep(0);
                                }}
                            >
                                {t("Register another member")}
                            </button>
                        </>
                    ) : (
                        <>
                            {register && (
                                <ol
                                    className="flow-progress"
                                    aria-label={t("Step {current} of {total}", {
                                        current: step + 1,
                                        total: 3,
                                    })}
                                >
                                    {registerSteps.map((label, index) => (
                                        <li
                                            key={label}
                                            className={
                                                index < step
                                                    ? "is-done"
                                                    : index === step
                                                      ? "is-current"
                                                      : ""
                                            }
                                            aria-current={
                                                index === step
                                                    ? "step"
                                                    : undefined
                                            }
                                        >
                                            <button
                                                type="button"
                                                disabled={index >= step}
                                                onClick={() => {
                                                    setError("");
                                                    setStep(index);
                                                }}
                                            >
                                                <span>
                                                    {index < step ? (
                                                        <Check size={13} />
                                                    ) : (
                                                        index + 1
                                                    )}
                                                </span>
                                                {t(label)}
                                            </button>
                                        </li>
                                    ))}
                                </ol>
                            )}
                            <p
                                className="flow-announce"
                                role="status"
                                aria-live="polite"
                            >
                                {register
                                    ? `${t("Step {current} of {total}", { current: step + 1, total: 3 })}: ${t(registerSteps[step])}`
                                    : ""}
                            </p>
                            <h1>{title}</h1>
                            <p className="auth-description">{description}</p>
                            <form
                                ref={form}
                                onSubmit={submit}
                                noValidate
                                className={shaking ? "has-shake" : ""}
                                onAnimationEnd={(event) => {
                                    if (event.target === event.currentTarget)
                                        setShaking(false);
                                }}
                                onChange={() => setError("")}
                            >
                                {register ? (
                                    <>
                                        <div
                                            className="flow-step"
                                            hidden={step !== 0}
                                        >
                                            <PhotoUpload name={fullName} />
                                            <label>
                                                {t("Full name")}
                                                <input
                                                    name="name"
                                                    autoComplete="name"
                                                    value={fullName}
                                                    onChange={(event) =>
                                                        setFullName(
                                                            event.target.value,
                                                        )
                                                    }
                                                    placeholder={t(
                                                        "e.g. Khalid",
                                                    )}
                                                    maxLength={120}
                                                />
                                            </label>
                                        </div>
                                        <div
                                            className="flow-step"
                                            hidden={step !== 1}
                                        >
                                            <label>
                                                {t("Email address")}
                                                <span
                                                    className={
                                                        "flow-field" +
                                                        (email && emailValid
                                                            ? " is-valid"
                                                            : "")
                                                    }
                                                >
                                                    <Mail
                                                        size={17}
                                                        aria-hidden="true"
                                                    />
                                                    <input
                                                        name="email"
                                                        type="email"
                                                        autoComplete="email"
                                                        placeholder="you@example.com"
                                                        value={email}
                                                        onChange={(event) =>
                                                            setEmail(
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                    />
                                                    <Check
                                                        className="flow-ok"
                                                        size={17}
                                                        aria-hidden="true"
                                                    />
                                                </span>
                                            </label>
                                            <label>
                                                {t("Phone number")}
                                                <span
                                                    className={
                                                        "flow-field" +
                                                        (phone && phoneValid
                                                            ? " is-valid"
                                                            : "")
                                                    }
                                                >
                                                    <Phone
                                                        size={17}
                                                        aria-hidden="true"
                                                    />
                                                    <input
                                                        name="phone"
                                                        type="tel"
                                                        autoComplete="tel"
                                                        placeholder="+212600000000"
                                                        dir="ltr"
                                                        value={phone}
                                                        onChange={(event) =>
                                                            setPhone(
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                    />
                                                    <Check
                                                        className="flow-ok"
                                                        size={17}
                                                        aria-hidden="true"
                                                    />
                                                </span>
                                                <small>
                                                    {t(
                                                        "Include country code, without spaces.",
                                                    )}
                                                </small>
                                            </label>
                                        </div>
                                        <div
                                            className="flow-step"
                                            hidden={step !== 2}
                                        >
                                            <div className="member-preview">
                                                <div className="member-preview-top">
                                                    {preview ? (
                                                        <img
                                                            src={preview}
                                                            alt={t(
                                                                "Your photo preview",
                                                            )}
                                                        />
                                                    ) : (
                                                        <span aria-hidden="true" />
                                                    )}
                                                    <div>
                                                        <small>
                                                            {t(
                                                                "Membership request",
                                                            )}
                                                        </small>
                                                        <strong dir="auto">
                                                            {fullName.trim()}
                                                        </strong>
                                                    </div>
                                                </div>
                                                <dl>
                                                    <div>
                                                        <dt>
                                                            {t("Email address")}
                                                        </dt>
                                                        <dd dir="ltr">
                                                            {email.trim()}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt>
                                                            {t("Phone number")}
                                                        </dt>
                                                        <dd dir="ltr">
                                                            {compactPhone(
                                                                phone,
                                                            )}
                                                        </dd>
                                                    </div>
                                                </dl>
                                                <div className="member-preview-actions">
                                                    <button
                                                        type="button"
                                                        className="text-button"
                                                        onClick={() =>
                                                            setStep(0)
                                                        }
                                                    >
                                                        <Pencil size={14} />
                                                        {t("Edit")}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div
                                            className="flow-step"
                                            hidden={step !== 0}
                                        >
                                            <label>
                                                {t("Email or phone number")}
                                                <span
                                                    className={
                                                        "flow-field" +
                                                        (login && loginValid
                                                            ? " is-valid"
                                                            : "")
                                                    }
                                                >
                                                    {loginIsEmail ? (
                                                        <Mail
                                                            size={17}
                                                            aria-hidden="true"
                                                        />
                                                    ) : (
                                                        <Phone
                                                            size={17}
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                    <input
                                                        name="login"
                                                        autoComplete="username"
                                                        placeholder={t(
                                                            "you@example.com or +212…",
                                                        )}
                                                        value={login}
                                                        onChange={(event) =>
                                                            setLogin(
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                    />
                                                    <Check
                                                        className="flow-ok"
                                                        size={17}
                                                        aria-hidden="true"
                                                    />
                                                </span>
                                            </label>
                                        </div>
                                        <div
                                            className="flow-step"
                                            hidden={step !== 1}
                                        >
                                            <p className="flow-identity">
                                                <span dir="ltr">
                                                    {login.trim()}
                                                </span>
                                                <button
                                                    type="button"
                                                    className="text-button"
                                                    onClick={back}
                                                >
                                                    {t("Change")}
                                                </button>
                                            </p>
                                            <PasswordInput
                                                label={t("Password")}
                                                name="password"
                                                defaultValue={
                                                    credentials?.password
                                                }
                                                autoComplete="current-password"
                                                placeholder={t(
                                                    "Enter your password",
                                                )}
                                                onKeyDown={(event) =>
                                                    setCapsLock(
                                                        event.getModifierState?.(
                                                            "CapsLock",
                                                        ) ?? false,
                                                    )
                                                }
                                                onKeyUp={(event) =>
                                                    setCapsLock(
                                                        event.getModifierState?.(
                                                            "CapsLock",
                                                        ) ?? false,
                                                    )
                                                }
                                            />
                                            {capsLock && (
                                                <p
                                                    className="flow-caps"
                                                    role="status"
                                                >
                                                    <TriangleAlert size={15} />
                                                    {t("Caps Lock is on")}
                                                </p>
                                            )}
                                            <p className="form-help">
                                                <ShieldCheck size={15} />
                                                {t(
                                                    "Use the password given by your club manager.",
                                                )}
                                            </p>
                                        </div>
                                    </>
                                )}
                                {error && (
                                    <div
                                        className="error flow-error"
                                        role="alert"
                                        key={shake}
                                    >
                                        {error}
                                    </div>
                                )}
                                <div className="flow-buttons">
                                    {step > 0 && (
                                        <button
                                            type="button"
                                            className="button secondary flow-back"
                                            onClick={back}
                                            aria-label={t("Back")}
                                        >
                                            <ArrowLeft size={18} />
                                        </button>
                                    )}
                                    <button
                                        className="button primary full"
                                        disabled={busy}
                                    >
                                        {busy
                                            ? t("Just a moment…")
                                            : step < lastStep
                                              ? t("Continue")
                                              : register
                                                ? t("Create my ticket")
                                                : t("Sign in")}
                                        {step < lastStep || !register ? (
                                            step < lastStep ? (
                                                <ArrowRight size={18} />
                                            ) : (
                                                <Lock size={17} />
                                            )
                                        ) : (
                                            <ArrowRight size={18} />
                                        )}
                                    </button>
                                </div>
                            </form>
                            <p className="auth-switch">
                                {register
                                    ? t("Already a member?")
                                    : t("New around here?")}{" "}
                                <button type="button" onClick={switchMode}>
                                    {register
                                        ? t("Sign in")
                                        : t("Join the club")}
                                </button>
                            </p>
                        </>
                    )}
                </div>
            </main>
            {welcome && (
                <div className="welcome-curtain" role="status">
                    <Avatar user={welcome} large />
                    <strong dir="auto">
                        {t("Welcome, {name}", {
                            name: welcome.name.split(" ")[0],
                        })}
                    </strong>
                    <span>{t("Opening your space…")}</span>
                </div>
            )}
        </div>
    );
}

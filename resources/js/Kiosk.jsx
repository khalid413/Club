import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock3, LogOut, Maximize, ScanLine } from "lucide-react";
import "../css/kiosk.css";
import Avatar from "./Avatar";
import { t } from "./i18n";
import { playTone } from "./scanTone";

const SHOW_RESULT_MS = 4000;
const SAME_CODE_MS = 6000;

/**
 * The check-in station: a full-screen page left open on the entrance computer. The webcam reads
 * the QR codes, each member is welcomed with name and photo, and the next one can scan right away.
 * Scans are only accepted while the day's meeting is open: before it starts or after it closes
 * the station shows the reason and records nothing.
 */
export default function Kiosk({ api, today, canExit, exit }) {
    const [camera, setCamera] = useState(false),
        [error, setError] = useState(""),
        [result, setResult] = useState(null),
        [count, setCount] = useState(null),
        [sound, setSound] = useState(true),
        [clock, setClock] = useState(() => new Date());
    const scanner = useRef(null),
        lock = useRef(false),
        seen = useRef(new Map()),
        audio = useRef(null),
        timer = useRef(null),
        mounted = useRef(true),
        soundOn = useRef(true);
    soundOn.current = sound;

    useEffect(() => {
        mounted.current = true;
        const tick = setInterval(() => setClock(new Date()), 1000);
        return () => {
            mounted.current = false;
            clearInterval(tick);
            clearTimeout(timer.current);
            if (scanner.current?.isScanning)
                scanner.current.stop().catch(() => {});
            audio.current?.close?.();
        };
    }, []);

    useEffect(() => {
        const day = today();
        api(`admin/attendance?date=${day}&month=${day.slice(0, 7)}`)
            .then((data) => mounted.current && setCount(data.today))
            .catch(() => {});
    }, []);

    // Keeps the screen awake while the station is open.
    useEffect(() => {
        let lease = null;
        const hold = async () => {
            try {
                lease = await navigator.wakeLock?.request("screen");
            } catch {
                lease = null;
            }
        };
        const again = () => document.visibilityState === "visible" && hold();
        hold();
        document.addEventListener("visibilitychange", again);
        return () => {
            document.removeEventListener("visibilitychange", again);
            lease?.release?.().catch(() => {});
        };
    }, []);

    async function submit(code) {
        const key = String(code),
            now = Date.now();
        if (lock.current || now - (seen.current.get(key) || 0) < SAME_CODE_MS)
            return;
        lock.current = true;
        seen.current.set(key, now);
        try {
            const data = await api("admin/scan", {
                method: "POST",
                body: { code, mode: "attendance" },
            });
            playTone(audio, data.duplicate ? "again" : "ok", soundOn.current);
            show({
                kind: data.duplicate ? "again" : "ok",
                user: data.user,
                late: data.late_minutes || 0,
            });
            setCount(data.today);
        } catch (e) {
            playTone(audio, "error", soundOn.current);
            show({ kind: "error", message: e.message });
        } finally {
            lock.current = false;
        }
    }

    function show(next) {
        if (!mounted.current) return;
        setResult(next);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setResult(null), SHOW_RESULT_MS);
    }

    async function start() {
        setError("");
        try {
            const { Html5Qrcode } = await import("html5-qrcode");
            const Context = window.AudioContext || window.webkitAudioContext;
            if (Context && !audio.current) audio.current = new Context();
            audio.current?.resume?.();
            const reader = scanner.current || new Html5Qrcode("kiosk-reader");
            scanner.current = reader;
            if (reader.isScanning) return;
            await reader.start(
                { facingMode: "user" },
                { fps: 10, qrbox: { width: 260, height: 260 } },
                submit,
                () => {},
            );
            if (!mounted.current) {
                await reader.stop();
                return;
            }
            setCamera(true);
        } catch {
            setCamera(false);
            setError(
                t(
                    "Camera unavailable. Allow camera access on an HTTPS connection, then try again.",
                ),
            );
        }
    }

    // The camera starts by itself; if the browser needs a click, the button below does it.
    useEffect(() => {
        start();
    }, []);

    // If the camera stops (device unplugged, sleep), try again every 30 seconds.
    useEffect(() => {
        const watch = setInterval(() => {
            if (mounted.current && !scanner.current?.isScanning) start();
        }, 30000);
        return () => clearInterval(watch);
    }, []);

    const fullscreen = () => document.documentElement.requestFullscreen?.();
    const time = clock.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
    });

    return (
        <div
            className="kiosk"
            role="application"
            aria-label={t("Check-in station")}
        >
            <header className="kiosk-top">
                <strong>{t("Check-in station")}</strong>
                <span className="kiosk-clock">
                    <Clock3 size={20} aria-hidden="true" />
                    {time}
                </span>
                <span className="kiosk-count">
                    {count === null
                        ? ""
                        : t("{count} checked in today", { count })}
                </span>
                <label className="kiosk-sound">
                    <input
                        type="checkbox"
                        checked={sound}
                        onChange={(e) => setSound(e.target.checked)}
                    />
                    {t("Sound")}
                </label>
                <button
                    type="button"
                    className="kiosk-tool"
                    onClick={fullscreen}
                >
                    <Maximize size={18} />
                    {t("Full screen")}
                </button>
                {canExit && (
                    <button type="button" className="kiosk-tool" onClick={exit}>
                        <LogOut size={18} />
                        {t("Leave the station")}
                    </button>
                )}
            </header>
            <main className="kiosk-body">
                <section className="kiosk-camera">
                    <div id="kiosk-reader" />
                    {!camera && (
                        <div className="kiosk-start">
                            <ScanLine size={72} aria-hidden="true" />
                            <button
                                type="button"
                                className="button primary"
                                onClick={start}
                            >
                                {t("Start the camera")}
                            </button>
                            {error && <p role="alert">{error}</p>}
                        </div>
                    )}
                </section>
                <section
                    className={
                        "kiosk-welcome " + (result ? result.kind : "idle")
                    }
                    role="status"
                    aria-live="polite"
                >
                    {result?.user ? (
                        <>
                            <Avatar user={result.user} large />
                            <h1 dir="auto">{result.user.name}</h1>
                            <p>
                                <CheckCircle2 size={26} aria-hidden="true" />
                                {t(
                                    result.kind === "again"
                                        ? "Already checked in today."
                                        : "Welcome! You are checked in.",
                                )}
                            </p>
                            {result.late > 0 && (
                                <span className="kiosk-late">
                                    {t("Late {minutes} min", {
                                        minutes: result.late,
                                    })}
                                </span>
                            )}
                        </>
                    ) : result ? (
                        <>
                            <h1>{t("Not recorded")}</h1>
                            <p>{result.message}</p>
                        </>
                    ) : (
                        <>
                            <ScanLine size={64} aria-hidden="true" />
                            <h1>{t("Show your QR code to the camera")}</h1>
                            <p>{t("Ready for the next member.")}</p>
                        </>
                    )}
                </section>
            </main>
        </div>
    );
}

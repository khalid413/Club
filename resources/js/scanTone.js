/**
 * Short tones for the check-in screens: rising for a new check-in, a double tone when the person
 * is already in, a low buzz for a refusal. The audio context is kept in `audio`, a React ref that
 * should be created from a click so the browser allows the sound.
 */
export function playTone(audio, kind, sound = true) {
    try {
        if (navigator.vibrate) {
            navigator.vibrate(kind === "ok" ? 60 : [40, 40, 40]);
        }
        if (!sound) return;
        const Context = window.AudioContext || window.webkitAudioContext;
        audio.current = audio.current || new Context();
        const ctx = audio.current;
        ctx.resume?.();
        const steps =
            kind === "ok"
                ? [
                      [880, 0],
                      [1318, 0.12],
                  ]
                : kind === "again"
                  ? [
                        [660, 0],
                        [660, 0.16],
                    ]
                  : [
                        [220, 0],
                        [170, 0.16],
                    ];
        for (const [frequency, delay] of steps) {
            const oscillator = ctx.createOscillator(),
                gain = ctx.createGain(),
                at = ctx.currentTime + delay;
            oscillator.type = kind === "error" ? "sawtooth" : "sine";
            oscillator.frequency.value = frequency;
            gain.gain.setValueAtTime(0.0001, at);
            gain.gain.exponentialRampToValueAtTime(0.3, at + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
            oscillator.connect(gain).connect(ctx.destination);
            oscillator.start(at);
            oscillator.stop(at + 0.16);
        }
    } catch {
        /* A device without audio simply stays silent. */
    }
}

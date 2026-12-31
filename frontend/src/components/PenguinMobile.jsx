import { useEffect, useRef, useState } from "react";
import cursor from "./PenguinCursor.module.css";
import styles from "./PenguinMobile.module.css";
import { TAP_TRICKS, TRICK_CLASS, pickTrick } from "./penguinTricks";
import { prefersReducedMotion } from "../utils/motion";

/* Lines the penguin says now and then in a small bubble. */
const LINES = [
  "Hi there!",
  "Tap me for a trick!",
  "Waddle waddle.",
  "What a nice page.",
  "Take a slow breath.",
  "I like it here.",
  "Be kind to yourself.",
  "Need a hand? Look around.",
  "One more tap?",
  "Sending good vibes!",
];

/* Time the bubble stays on screen, in milliseconds. */
const SAY_FOR = 3600;
/* The pause between two lines, in milliseconds. */
const SAY_MIN = 9000;
const SAY_MAX = 16000;
/* A tap sometimes gets a short reply. */
const REPLY_CHANCE = 0.5;

/**
 * A penguin for phones and tablets.
 * It takes the place of the Back to top button in the bottom-right corner.
 * A tap plays a random trick, sometimes a short line, and goes back to the top.
 */
export default function PenguinMobile({ enabled = true }) {
  const buttonRef = useRef(null);
  const [supported, setSupported] = useState(false);
  const [trick, setTrick] = useState("");
  const [line, setLine] = useState("");

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const coarse = window.matchMedia("(hover: none), (pointer: coarse)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    /* Only a touch screen gets this penguin. */
    const sync = () => setSupported(coarse.matches && !fine.matches && !calm.matches);
    sync();
    fine.addEventListener("change", sync);
    coarse.addEventListener("change", sync);
    calm.addEventListener("change", sync);
    return () => {
      fine.removeEventListener("change", sync);
      coarse.removeEventListener("change", sync);
      calm.removeEventListener("change", sync);
    };
  }, []);

  const active = enabled && supported;

  useEffect(() => {
    if (!active) return undefined;
    const button = buttonRef.current;
    if (!button) return undefined;

    let trickTimer = 0;
    let sayTimer = 0;
    let hideTimer = 0;
    let lastTrick = "";
    let lastLine = -1;

    /* Show one line in the bubble for a short time. */
    const speak = () => {
      let i = Math.floor(Math.random() * LINES.length);
      if (i === lastLine) i = (i + 1) % LINES.length;
      lastLine = i;
      setLine(LINES[i]);
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => setLine(""), SAY_FOR);
    };

    /* Plan the next line. Nothing is planned while the tab is hidden. */
    const nextSay = () => {
      window.clearTimeout(sayTimer);
      if (document.hidden) return;
      const wait = SAY_MIN + Math.random() * (SAY_MAX - SAY_MIN);
      sayTimer = window.setTimeout(() => {
        speak();
        nextSay();
      }, wait);
    };

    /* A tap plays one random trick, like the Back to top button, and goes up. */
    const onTap = () => {
      const { name, ms } = pickTrick(TAP_TRICKS, lastTrick);
      lastTrick = name;
      window.clearTimeout(trickTimer);
      setTrick(name);
      trickTimer = window.setTimeout(() => setTrick(""), ms);
      if (Math.random() < REPLY_CHANCE) speak();
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
    };

    const onVisibility = () => {
      if (document.hidden) {
        window.clearTimeout(sayTimer);
        window.clearTimeout(hideTimer);
        setLine("");
      } else {
        nextSay();
      }
    };

    nextSay();
    button.addEventListener("click", onTap);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearTimeout(trickTimer);
      window.clearTimeout(sayTimer);
      window.clearTimeout(hideTimer);
      button.removeEventListener("click", onTap);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [active]);

  if (!active) return null;

  const stageClass = [cursor.stage, cursor.visible, TRICK_CLASS[trick] || ""]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={styles.root}>
      <div className={stageClass} aria-hidden="true">
        <div className={cursor.body}>
          <div className={cursor.hop}>
            <svg className={cursor.penguin} viewBox="0 0 34 40" focusable="false">
              <defs>
                <radialGradient id="mpenguBody" cx="34%" cy="22%" r="82%">
                  <stop offset="0%" stopColor="#6b7694" />
                  <stop offset="48%" stopColor="#3b4463" />
                  <stop offset="100%" stopColor="#1b2136" />
                </radialGradient>
                <radialGradient id="mpenguBelly" cx="40%" cy="24%" r="82%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="68%" stopColor="#f3f6fa" />
                  <stop offset="100%" stopColor="#d3dbe7" />
                </radialGradient>
                <linearGradient id="mpenguBeak" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f6c592" />
                  <stop offset="55%" stopColor="#e59b5c" />
                  <stop offset="100%" stopColor="#c4743a" />
                </linearGradient>
                <linearGradient id="mpenguFoot" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f4c79b" />
                  <stop offset="100%" stopColor="#cc8a48" />
                </linearGradient>
                <radialGradient id="mpenguGround" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(27, 33, 54, 0.38)" />
                  <stop offset="62%" stopColor="rgba(27, 33, 54, 0.16)" />
                  <stop offset="100%" stopColor="rgba(27, 33, 54, 0)" />
                </radialGradient>
                <radialGradient id="mpenguShade" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(15, 20, 36, 0)" />
                  <stop offset="62%" stopColor="rgba(15, 20, 36, 0)" />
                  <stop offset="100%" stopColor="rgba(15, 20, 36, 0.55)" />
                </radialGradient>
                <linearGradient id="mpenguShine" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="rgba(255, 255, 255, 0.6)" />
                  <stop offset="70%" stopColor="rgba(255, 255, 255, 0)" />
                </linearGradient>
              </defs>

              <ellipse className={cursor.shadow} cx="17" cy="37.2" rx="11.5" ry="3.6" fill="url(#mpenguGround)" />

              <g>
                <ellipse className={cursor.footLeft} cx="12.4" cy="34.4" rx="3.6" ry="1.9" fill="url(#mpenguFoot)" />
                <ellipse className={cursor.footRight} cx="21.6" cy="34.4" rx="3.6" ry="1.9" fill="url(#mpenguFoot)" />

                <g className={cursor.flipperLeft}>
                  <ellipse cx="6.1" cy="23.4" rx="2.5" ry="6.2" transform="rotate(12 6.1 23.4)" fill="url(#mpenguBody)" />
                  <ellipse cx="6.6" cy="22.4" rx="1" ry="4.4" transform="rotate(12 6.6 22.4)" fill="url(#mpenguShine)" opacity="0.5" />
                </g>
                <g className={cursor.flipperRight}>
                  <ellipse cx="27.9" cy="23.4" rx="2.5" ry="6.2" transform="rotate(-12 27.9 23.4)" fill="url(#mpenguBody)" />
                  <ellipse cx="27.4" cy="22.4" rx="1" ry="4.4" transform="rotate(-12 27.4 22.4)" fill="url(#mpenguShine)" opacity="0.5" />
                </g>

                <ellipse cx="17" cy="21" rx="11" ry="13" fill="url(#mpenguBody)" />
                <ellipse cx="17" cy="21" rx="11" ry="13" fill="url(#mpenguShade)" />
                <ellipse cx="12.2" cy="11.6" rx="4.6" ry="3.1" transform="rotate(-26 12.2 11.6)" fill="url(#mpenguShine)" opacity="0.75" />
                <path
                  d="M7.7 13.4c-1.5 5.2-1.1 11 1.5 15.2"
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.34)"
                  strokeWidth="1.1"
                  strokeLinecap="round"
                />

                <ellipse cx="17" cy="22.4" rx="7.6" ry="9.3" fill="url(#mpenguBelly)" />
                <ellipse cx="17" cy="27.6" rx="5.6" ry="3.2" fill="rgba(120, 133, 160, 0.22)" />
                <ellipse cx="14.6" cy="17.4" rx="3.2" ry="4.2" fill="url(#mpenguShine)" opacity="0.55" />

                <ellipse className={cursor.blush} cx="11.4" cy="20.6" rx="1.6" ry="1.1" />
                <ellipse className={cursor.blush} cx="22.6" cy="20.6" rx="1.6" ry="1.1" />

                <g>
                  <g className={cursor.eyes}>
                    <circle className={cursor.pupil} cx="14" cy="17.2" r="1.75" />
                    <circle className={cursor.pupil} cx="20" cy="17.2" r="1.75" />
                    <circle className={cursor.glint} cx="13.4" cy="16.6" r="0.6" />
                    <circle className={cursor.glint} cx="19.4" cy="16.6" r="0.6" />
                  </g>
                  <g className={cursor.happyEyes}>
                    <path d="M12.2 17.6q1.8-2 3.6 0" fill="none" stroke="#1b2136" strokeWidth="1.2" strokeLinecap="round" />
                    <path d="M18.2 17.6q1.8-2 3.6 0" fill="none" stroke="#1b2136" strokeWidth="1.2" strokeLinecap="round" />
                  </g>
                  <g className={cursor.brows}>
                    <path d="M12.2 14.4 15.6 15.2" stroke="#1b2136" strokeWidth="1" strokeLinecap="round" />
                    <path d="M21.8 14.4 18.4 15.2" stroke="#1b2136" strokeWidth="1" strokeLinecap="round" />
                  </g>
                </g>

                <path d="M14.4 19.6 17 20.5 19.6 19.6 17 22.6 Z" fill="url(#mpenguBeak)" />
                <path d="M15.4 20.6 17 21.1 18.6 20.6 17 22.4 Z" fill="rgba(150, 82, 34, 0.35)" />
                <ellipse className={cursor.beakOpen} cx="17" cy="21.6" rx="1.5" ry="1.9" fill="#a95f31" />

                <g>
                  <path d="M12.6 30.6 17 36 21.4 30.6 Z" fill="url(#mpenguBody)" />
                  <path d="M14.8 31.6 17 34.6 19.2 31.6 Z" fill="url(#mpenguShine)" opacity="0.35" />
                </g>

                <g className={cursor.sparkles}>
                  <path d="M27 12.5 28 15 30.5 16 28 17 27 19.5 26 17 23.5 16 26 15 Z" />
                  <path d="M7 20 7.7 21.8 9.5 22.5 7.7 23.2 7 25 6.3 23.2 4.5 22.5 6.3 21.8 Z" />
                </g>
                <ellipse className={cursor.sweat} cx="24.6" cy="18.4" rx="1" ry="1.5" />
                <ellipse
                  className={cursor.busyRing}
                  cx="17"
                  cy="21"
                  rx="15.4"
                  ry="18.2"
                  fill="none"
                  stroke="#2f6f5e"
                  strokeWidth="1.1"
                  strokeDasharray="4 5"
                  strokeLinecap="round"
                />
              </g>
              <g className={cursor.zzz}>
                <text className={cursor.zzzOne} x="23" y="13">z</text>
                <text className={cursor.zzzTwo} x="25.5" y="9">z</text>
                <text className={cursor.zzzThree} x="28" y="5">z</text>
              </g>
            </svg>
          </div>
        </div>
      </div>
      <div
        className={[styles.bubble, line ? styles.bubbleShow : ""]
          .filter(Boolean)
          .join(" ")}
        aria-hidden="true"
      >
        {line}
      </div>
      <button
        type="button"
        ref={buttonRef}
        className={styles.tap}
        aria-label="Penguin. Tap for a trick and go back to the top."
      />
    </div>
  );
}

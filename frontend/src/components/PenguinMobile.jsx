import { useEffect, useRef, useState } from "react";
import cursor from "./PenguinCursor.module.css";
import styles from "./PenguinMobile.module.css";
import { TAP_TRICKS, TRICK_CLASS, pickTrick } from "./penguinTricks";
import { prefersReducedMotion } from "../utils/motion";

/* Lines the penguin says now and then in a small bubble. */
const LINES = [
  "How are you feeling today?",
  "It is okay to rest.",
  "One small step is still progress.",
  "You do not have to carry it alone.",
  "Take a slow breath with me.",
  "Hard days do not last forever.",
  "Asking for help is a brave step.",
  "Be as kind to yourself as to a friend.",
  "Your feelings are valid.",
  "A short break can help.",
  "Need to talk? Book a chat with us.",
  "Small habits build strong minds.",
  "You matter, even on quiet days.",
  "Talk to someone you trust today.",
  "Tap me to go back to the top.",
];

/* Time the bubble stays on screen, in milliseconds. */
const SAY_FOR = 3600;
/* The pause between two lines, in milliseconds. Longer on purpose. */
const SAY_MIN = 20000;
const SAY_MAX = 36000;
/* No bubble for a short time after the user scrolls. */
const SCROLL_QUIET = 1000;
/* A tap sometimes gets a short reply. */
const REPLY_CHANCE = 0.5;
/* A tap must be short and still. A swipe scrolls the page and does nothing. */
const TAP_MOVE = 12;
const TAP_MAX_MS = 600;
/* Go to the top only when the page is down at least this far. */
const SCROLL_MIN = 120;
/* Recent lines are skipped so the same line does not come back soon. */
const RECENT_KEY = "dll-penguin-recent";
const RECENT_KEEP = 5;

/* Read the recent line list for this browser tab. */
function loadRecent() {
  try {
    const raw = JSON.parse(window.sessionStorage.getItem(RECENT_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter((n) => Number.isInteger(n) && n >= 0 && n < LINES.length);
  } catch {
    return [];
  }
}

function saveRecent(list) {
  try {
    window.sessionStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    /* Storage is blocked. The list still lives in memory. */
  }
}
/* First-visit hint: what the penguin does. It shows one time only. */
const HINT_KEY = "dll-penguin-hint";
const HINT_TEXT = "Tap me to go back to the top.";
const HINT_DELAY = 1200;
const HINT_FOR = 5000;

/* Read the hint flag. A blocked storage counts as seen. */
function hintSeen() {
  try {
    return window.localStorage.getItem(HINT_KEY) === "1";
  } catch {
    return true;
  }
}

function markHintSeen() {
  try {
    window.localStorage.setItem(HINT_KEY, "1");
  } catch {
    /* Storage is blocked. Nothing to save. */
  }
}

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
  const [hint, setHint] = useState("");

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
    let hintTimer = 0;
    let hintHideTimer = 0;
    let quietTimer = 0;
    let lastTrick = "";
    let press = null;
    let recent = loadRecent();
    /* Time of the last scroll by the user, not by a tap on the penguin. */
    let lastUserScrollAt = -1e9;
    /* Scroll events from our own smooth scroll to the top are ignored. */
    let ignoreScrollUntil = 0;
    /* The hint can pause while the user scrolls or types, then go on. */
    let hintLeft = HINT_FOR;
    let hintRunning = false;
    let hintStart = 0;

    /* True while the user is typing in a field. */
    const isTyping = () => {
      const el = document.activeElement;
      if (!el) return false;
      const tag = el.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
    };

    /* No bubble while the tab is hidden, the user types, or just scrolled. */
    const isBusy = () =>
      document.hidden || isTyping() || performance.now() - lastUserScrollAt < SCROLL_QUIET;

    const hideLine = () => {
      window.clearTimeout(hideTimer);
      setLine("");
    };

    /* Show the hint and count down its time. */
    const startHint = () => {
      if (hintRunning || hintLeft <= 0 || isBusy()) return;
      hintRunning = true;
      hintStart = performance.now();
      setHint(HINT_TEXT);
      window.clearTimeout(hintHideTimer);
      hintHideTimer = window.setTimeout(() => {
        hintRunning = false;
        hintLeft = 0;
        setHint("");
      }, hintLeft);
    };

    /* Pause the hint and keep the time it has left. */
    const pauseHint = () => {
      if (!hintRunning) return;
      hintRunning = false;
      hintLeft = Math.max(0, hintLeft - (performance.now() - hintStart));
      window.clearTimeout(hintHideTimer);
      setHint("");
    };

    /* The user found him. The hint is no longer needed. */
    const dropHint = () => {
      hintRunning = false;
      hintLeft = 0;
      window.clearTimeout(hintHideTimer);
      setHint("");
    };

    /* Run a check when the user seems to be quiet again. */
    const resumeSoon = () => {
      window.clearTimeout(quietTimer);
      quietTimer = window.setTimeout(() => {
        if (document.hidden) return;
        if (isBusy()) {
          resumeSoon();
          return;
        }
        startHint();
      }, SCROLL_QUIET + 100);
    };

    /* Show one random line that is not in the recent list. */
    const speak = () => {
      if (isTyping()) return;
      let pool = LINES.map((_, i) => i).filter((i) => !recent.includes(i));
      if (!pool.length) pool = LINES.map((_, i) => i);
      const i = pool[Math.floor(Math.random() * pool.length)];
      recent = [...recent, i].slice(-RECENT_KEEP);
      saveRecent(recent);
      setLine(LINES[i]);
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => setLine(""), SAY_FOR);
    };

    /* Plan the next line. If the user is busy, try again later. */
    const scheduleSay = (wait) => {
      window.clearTimeout(sayTimer);
      if (document.hidden) return;
      const delay = wait ?? SAY_MIN + Math.random() * (SAY_MAX - SAY_MIN);
      sayTimer = window.setTimeout(() => {
        if (isBusy()) {
          scheduleSay(1500);
          return;
        }
        speak();
        scheduleSay();
      }, delay);
    };

    /* A tap plays one random trick, like the Back to top button, and goes up. */
    const onTap = () => {
      dropHint();
      const { name, ms } = pickTrick(TAP_TRICKS, lastTrick);
      lastTrick = name;
      window.clearTimeout(trickTimer);
      setTrick(name);
      trickTimer = window.setTimeout(() => setTrick(""), ms);
      ignoreScrollUntil = performance.now() + 1800;
      if (Math.random() < REPLY_CHANCE) speak();
      /* At the top of the page there is nowhere to go. Just play the trick. */
      if (window.scrollY > SCROLL_MIN) {
        window.scrollTo({
          top: 0,
          behavior: prefersReducedMotion() ? "auto" : "smooth",
        });
      }
    };

    /* A press is only a tap when it is short and does not move much. */
    const onPointerDown = (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
    };

    const onPointerMove = (e) => {
      if (!press || e.pointerId !== press.id) return;
      const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
      if (moved > TAP_MOVE) press = null;
    };

    const onPointerUp = (e) => {
      if (!press || e.pointerId !== press.id) return;
      const p = press;
      press = null;
      const moved = Math.hypot(e.clientX - p.x, e.clientY - p.y);
      const held = performance.now() - p.t;
      if (moved > TAP_MOVE || held > TAP_MAX_MS) return;
      onTap();
    };

    const onPointerCancel = () => {
      /* The browser took over for a scroll. Not a tap. */
      press = null;
    };

    const onClick = (e) => {
      /* Keyboard only: Enter or Space gives detail 0. Pointer taps are above. */
      if (e.detail === 0) onTap();
    };

    const onScroll = () => {
      if (performance.now() < ignoreScrollUntil) return;
      lastUserScrollAt = performance.now();
      hideLine();
      pauseHint();
      resumeSoon();
    };

    const onFocusIn = () => {
      if (!isTyping()) return;
      hideLine();
      pauseHint();
    };

    const onFocusOut = () => {
      window.setTimeout(() => {
        if (!isTyping()) resumeSoon();
      }, 0);
    };

    const onVisibility = () => {
      if (document.hidden) {
        window.clearTimeout(sayTimer);
        window.clearTimeout(quietTimer);
        hideLine();
        pauseHint();
      } else {
        scheduleSay();
        resumeSoon();
      }
    };

    /* Show the first-visit hint one time, then save the flag. */
    if (!hintSeen()) {
      const tryHint = () => {
        if (isBusy()) {
          hintTimer = window.setTimeout(tryHint, 400);
          return;
        }
        markHintSeen();
        startHint();
      };
      hintTimer = window.setTimeout(tryHint, HINT_DELAY);
    }

    scheduleSay();
    button.addEventListener("pointerdown", onPointerDown);
    button.addEventListener("pointermove", onPointerMove);
    button.addEventListener("pointerup", onPointerUp);
    button.addEventListener("pointercancel", onPointerCancel);
    button.addEventListener("click", onClick);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);

    return () => {
      window.clearTimeout(trickTimer);
      window.clearTimeout(sayTimer);
      window.clearTimeout(hideTimer);
      window.clearTimeout(hintTimer);
      window.clearTimeout(hintHideTimer);
      window.clearTimeout(quietTimer);
      button.removeEventListener("pointerdown", onPointerDown);
      button.removeEventListener("pointermove", onPointerMove);
      button.removeEventListener("pointerup", onPointerUp);
      button.removeEventListener("pointercancel", onPointerCancel);
      button.removeEventListener("click", onClick);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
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
        className={[styles.bubble, line || hint ? styles.bubbleShow : ""]
          .filter(Boolean)
          .join(" ")}
        aria-hidden="true"
      >
        {line || hint}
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

import { useEffect, useRef, useState } from "react";
import styles from "./PenguinCursor.module.css";
import { CLICK_TRICKS, TRICK_CLASS, pickTrick } from "./penguinTricks";

/* Elements the penguin can hold on to. */
const INTERACTIVE =
  'a, button, [role="button"], input, textarea, select, label, summary';

/* How long the mouse must stay still before the penguin sleeps. */
const SLEEP_AFTER = 4000;
/* A still pointer starts a short pause before the penguin follows again. */
const IDLE_GAP = 500;
const FOLLOW_DELAY = 200;

/* Steady walking pace in pixels per second. */
const WALK_SPEED = 250;
/* The walk loop can slow down or speed up inside these limits. */
const WALK_SLOW_MIN = 0.8;
const WALK_SLOW_MAX = 1.5;
/* A gap this big starts a short faster walk to catch up. */
const CATCH_AFTER = 420;
const CATCH_FACTOR = 1.7;
/* The penguin stops when it is this close to its spot. */
const STOP_NEAR = 24;
/* It starts to walk again only when it is this far from its spot. */
const START_NEAR = 34;
/* The walk mode stays on for a short moment after the penguin stops. */
const WALK_HOLD = 150;
/* The walk pose blends into the idle pose over this many milliseconds. */
const SETTLE_MS = 260;

/* Small things the penguin does now and then when nothing happens. */
const WHIMS = ["look", "stretch", "peck", "bounce"];

/* Fun poses for the picture in the hero. Each visit takes the next one. */
const HERO_POSES = ["behind", "big", "side", "dance", "sleep"];

/* The picture poses use their own size. */
const HERO_SCALE = {
  behind: 1.05,
  big: 1.9,
  side: 1,
  dance: 1.05,
  sleep: 0.95,
};

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/* A short hash of the element text, so each element keeps its own pose. */
function hashOf(target) {
  const text = (target.getAttribute("aria-label") || target.textContent || "")
    .trim()
    .slice(0, 40);
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

const pick = (list, seed) => list[seed % list.length];

/* Gives each element a pose that suits its shape and place on the page. */
function choosePose(target, r) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const wide = r.width > 210;
  const tall = r.height > 86;
  const seed = hashOf(target);

  if (target.matches("input, textarea, select")) {
    return r.left > 60 ? "lean" : "stand";
  }
  /* The header has no room above, so the penguin hangs under its links. */
  if (r.top < 96) return "dangle";
  if (wide && tall) return pick(["peek", "hug"], seed);
  if (wide) {
    if (r.height >= 60) return pick(["sit", "sleep"], seed);
    /* A wide button often has text just above it. Stand at its side. */
    return vw - r.right > 54 ? "stand" : "sit";
  }
  if (tall) return pick(["cling", "lean"], seed);
  if (r.right > vw - 48) return "peek";
  if (r.left < 48) return "cling";
  if (r.bottom > vh - 70) return "dangle";
  return pick(["sit", "pop"], seed);
}

/* Places the penguin on the element. The anchor follows the element size. */
function placePose(pose, r, scale) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let x;
  let y;
  let tilt = 0;
  let flip = false;
  let mood = "calm";
  let clip = "none";

  switch (pose) {
    case "sit":
      x = r.left + r.width * 0.78;
      y = r.top - 18 * scale;
      break;
    case "stand":
      x = r.right + 20 * scale;
      y = r.top + r.height / 2;
      flip = true;
      break;
    case "cling":
      x = r.right + 13 * scale;
      y = r.top + r.height * 0.45;
      tilt = 58;
      break;
    case "hug":
      x = r.left - 4 * scale;
      y = r.bottom + 6 * scale;
      tilt = -16;
      mood = "happy";
      break;
    case "peek":
      x = r.right + 12 * scale;
      y = r.top + 6 * scale;
      tilt = 22;
      flip = true;
      mood = "surprised";
      break;
    case "lean":
      x = r.left - 12 * scale;
      y = r.bottom - 8 * scale;
      tilt = 16;
      flip = true;
      break;
    case "sleep":
      x = r.right - 22 * scale;
      y = r.top - 16 * scale;
      mood = "sleepy";
      break;
    case "dangle":
      x = r.left + r.width * 0.3;
      y = r.bottom + 20 * scale;
      tilt = 12;
      mood = "happy";
      break;
    /* Half of the body slips behind the picture and the edge covers it. */
    case "behind": {
      x = r.left + 4 * scale;
      y = r.top + r.height * 0.66;
      const halfW = 20 * scale;
      const overlap = Math.max(
        0,
        Math.min(x + halfW, r.right) - Math.max(x - halfW, r.left),
      );
      clip = overlap > 1 ? `inset(0px ${(overlap / scale).toFixed(1)}px 0px 0px)` : "none";
      break;
    }
    /* Stand in the middle of the picture and grow tall. */
    case "big":
      x = r.left + r.width * 0.5;
      y = r.top + r.height * 0.58;
      mood = "happy";
      break;
    /* Step out to the right side of the picture. */
    case "side":
      x = r.right + 18 * scale;
      y = r.bottom - 14 * scale;
      flip = true;
      break;
    /* Dance on the picture. */
    case "dance":
      x = r.left + r.width * 0.34;
      y = r.top + r.height * 0.44;
      mood = "happy";
      break;
    default: /* pop */
      x = r.left + r.width * 0.62;
      y = r.top - 20 * scale;
      break;
  }

  return {
    x: clamp(x, 24, vw - 24),
    y: clamp(y, 32, vh - 24),
    tilt,
    flip,
    mood,
    clip,
  };
}

const POSE_CLASS = {
  free: "",
  sit: styles.poseSit,
  stand: styles.poseStand,
  cling: styles.poseCling,
  hug: styles.poseHug,
  peek: styles.posePeek,
  lean: styles.poseLean,
  sleep: styles.poseSleep,
  dangle: styles.poseDangle,
  pop: styles.posePop,
  behind: styles.poseBehind,
  big: styles.poseBig,
  side: styles.poseSide,
  dance: styles.poseDance,
};

const MOOD_CLASS = {
  calm: "",
  happy: styles.moodHappy,
  surprised: styles.moodSurprised,
  sleepy: styles.moodSleepy,
  success: styles.moodSuccess,
  oops: styles.moodOops,
};

const WHIM_CLASS = {
  look: styles.whimLook,
  stretch: styles.whimStretch,
  peck: styles.whimPeck,
  bounce: styles.whimBounce,
};

/**
 * A penguin that follows the mouse on the public site.
 * Over a link or a button it sits, clings, hugs, peeks or dangles on it.
 * It is off on touch screens and when the user asks for less motion.
 */
export default function PenguinCursor({ enabled = true }) {
  const nodeRef = useRef(null);
  const cursorRef = useRef(null);
  const [supported, setSupported] = useState(false);
  const [mode, setMode] = useState("idle"); // idle | walk | hover | sleep
  const [pose, setPose] = useState("free");
  const [baseMood, setBaseMood] = useState("calm");
  const [reaction, setReaction] = useState("");
  const [flip, setFlip] = useState(false);
  const [whim, setWhim] = useState("");
  const [busy, setBusy] = useState(false);
  const [trick, setTrick] = useState("");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setSupported(fine.matches && !calm.matches);
    sync();
    fine.addEventListener("change", sync);
    calm.addEventListener("change", sync);
    return () => {
      fine.removeEventListener("change", sync);
      calm.removeEventListener("change", sync);
    };
  }, []);

  const active = enabled && supported;

  useEffect(() => {
    if (!active) return undefined;
    const node = nodeRef.current;
    const arrow = cursorRef.current;
    if (!node || !arrow) return undefined;

    const html = document.documentElement;
    html.classList.add(styles.nativeHidden);

    const point = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const target = { ...point };
    let modeNow = "idle";
    let poseNow = "free";
    let moodNow = "calm";
    let flipNow = false;
    let whimNow = "";
    let busyNow = false;
    let hovering = false;
    let hoverEl = null;
    let rect = null;
    let rectAt = 0;
    let poseFor = null;
    let reactionUntil = 0;
    let nextWhim = performance.now() + 4200;
    let frame = 0;
    let clickTimer = 0;
    let lastTrick = "";
    let reactionTimer = 0;
    let whimTimer = 0;
    let lastMove = performance.now();
    let lastTick = performance.now();
    let walkSlowNow = 1;
    let wakeAt = 0;
    let heroTurn = 0;
    let posedFor = null;
    let walkingNow = false;
    let walkHoldUntil = 0;
    let walkShown = false;
    let settleAnims = [];
    let parts = null;

    /* Blend the last walk frame into the idle pose, so it does not jump. */
    const stopSettle = () => {
      settleAnims.forEach((anim) => anim.cancel());
      settleAnims = [];
    };
    const startSettle = () => {
      stopSettle();
      if (!parts) {
        parts = [
          `.${styles.penguin}`,
          `.${styles.flipperLeft}`,
          `.${styles.flipperRight}`,
          `.${styles.footLeft}`,
          `.${styles.footRight}`,
        ].map((sel) => node.querySelector(sel));
      }
      settleAnims = parts
        .map((el) => {
          if (!el) return null;
          const from = window.getComputedStyle(el).transform;
          if (!from || from === "none") return null;
          return el.animate(
            [{ transform: from }, { transform: "none" }],
            { duration: SETTLE_MS, easing: "ease-out" },
          );
        })
        .filter(Boolean);
    };

    const setModeOnce = (next) => {
      if (next === modeNow) return;
      modeNow = next;
      setMode(next);
    };
    const setPoseOnce = (next) => {
      if (next === poseNow) return;
      poseNow = next;
      setPose(next);
    };
    const setMoodOnce = (next) => {
      if (next === moodNow) return;
      moodNow = next;
      setBaseMood(next);
    };
    const setFlipOnce = (next) => {
      if (next === flipNow) return;
      flipNow = next;
      setFlip(next);
    };
    const setWhimOnce = (next) => {
      if (next === whimNow) return;
      whimNow = next;
      setWhim(next);
    };
    const setBusyOnce = (next) => {
      if (next === busyNow) return;
      busyNow = next;
      setBusy(next);
    };

    /* A short feeling from outside: happy, success, oops or loading. */
    const flash = (name, ms) => {
      setReaction(name);
      reactionUntil = performance.now() + ms;
      window.clearTimeout(reactionTimer);
      reactionTimer = window.setTimeout(() => setReaction(""), ms);
    };

    const onStatus = (event) => {
      const status = event?.detail?.status;
      if (status === "success") flash("success", 1500);
      else if (status === "error") flash("oops", 1800);
      else if (status === "loading") flash("loading", 2600);
    };

    /* A new status or alert box tells the penguin what just happened. */
    const observer = new MutationObserver((records) => {
      records.forEach((record) => {
        record.addedNodes.forEach((added) => {
          if (!(added instanceof Element)) return;
          if (
            added.matches('[role="alert"], [data-penguin="error"]') ||
            added.querySelector('[role="alert"]')
          ) {
            flash("oops", 1800);
          } else if (
            added.matches('[role="status"], [data-penguin="success"]') ||
            added.querySelector('[role="status"]')
          ) {
            flash("success", 1500);
          }
        });
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });

    const onMove = (event) => {
      target.x = event.clientX;
      target.y = event.clientY;
      const hit =
        event.target instanceof Element ? event.target.closest(INTERACTIVE) : null;
      hovering = Boolean(hit);
      if (hit !== hoverEl) {
        hoverEl = hit;
        poseFor = null;
        rect = hit ? hit.getBoundingClientRect() : null;
        rectAt = performance.now();
      }
      /* After a rest, the penguin waits a moment before it moves again. */
      const movedAt = performance.now();
      if (movedAt - lastMove > IDLE_GAP) wakeAt = movedAt + FOLLOW_DELAY;

      lastMove = movedAt;
      setVisible(true);
      arrow.style.opacity = "1";
      arrow.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
    };

    const onDown = (event) => {
      /* A click starts one random trick. It is never the same trick twice. */
      const { name, ms } = pickTrick(CLICK_TRICKS, lastTrick);
      lastTrick = name;
      window.clearTimeout(clickTimer);
      setTrick(name);
      clickTimer = window.setTimeout(() => setTrick(""), ms);
      setVisible(true);
      lastMove = performance.now();
      const hit =
        event.target instanceof Element ? event.target.closest(INTERACTIVE) : null;
      if (hit) flash("happy", 850);
    };

    const onLeave = () => {
      setVisible(false);
      arrow.style.opacity = "0";
    };
    const onEnter = () => {
      setVisible(true);
      arrow.style.opacity = "1";
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTick) / 1000));
      lastTick = now;

      let goal = target;
      let attached = false;
      let waiting = false;
      let spot = null;
      let scale = 1;
      let gliding = false;

      if (hovering && hoverEl && hoverEl.isConnected) {
        if (now - rectAt > 100) {
          rect = hoverEl.getBoundingClientRect();
          rectAt = now;
        }
        if (rect && rect.width > 8 && rect.height > 8) {
          attached = true;
          if (!poseFor || poseFor.el !== hoverEl) {
            /* The hero picture gives the penguin one fun pose after another. */
            if (hoverEl.closest("[data-penguin-picture]")) {
              poseFor = { el: hoverEl, pose: HERO_POSES[heroTurn % HERO_POSES.length] };
              heroTurn += 1;
            } else {
              poseFor = { el: hoverEl, pose: choosePose(hoverEl, rect) };
            }
          }
          scale =
            HERO_SCALE[poseFor.pose] ??
            clamp(
              0.72,
              1.05,
              0.86 + Math.min(rect.width, 320) / 1400 + (rect.height > 60 ? 0.04 : 0),
            );
          spot = placePose(poseFor.pose, rect, scale);
          goal = spot;
        }
      }

      if (!attached) {
        /* Wait out the pause, then walk to the pointer again. */
        waiting = now < wakeAt;
        goal = waiting
          ? { ...point }
          : {
              x: clamp(target.x + 21, 24, window.innerWidth - 24),
              y: clamp(target.y + 16, 30, window.innerHeight - 26),
            };

        if (now > nextWhim && now - lastMove < SLEEP_AFTER) {
          setWhimOnce(WHIMS[Math.floor(Math.random() * WHIMS.length)]);
          window.clearTimeout(whimTimer);
          whimTimer = window.setTimeout(() => setWhimOnce(""), 1500);
          nextWhim = now + 5000 + Math.random() * 5000;
        }
      } else {
        setWhimOnce("");
      }

      if (reactionUntil && now > reactionUntil) {
        reactionUntil = 0;
        setReaction("");
      }

      /* Walk to the spot at a steady pace. A big gap walks a bit faster. */
      const gap = Math.hypot(goal.x - point.x, goal.y - point.y);
      if (attached && posedFor === hoverEl && gap > CATCH_AFTER) {
        /* The element moved far away: let go of the pose and walk again. */
        posedFor = null;
      }
      const pace = WALK_SPEED * (gap > CATCH_AFTER ? CATCH_FACTOR : 1);
      const stopNear = attached ? 1.5 : STOP_NEAR;
      const startNear = attached ? 1.5 : START_NEAR;
      let moved = 0;
      if (attached && posedFor === hoverEl && gap > stopNear) {
        /* The element moved a little: keep the pose and follow it. */
        gliding = true;
        moved = gap * 0.2;
        point.x += ((goal.x - point.x) / gap) * moved;
        point.y += ((goal.y - point.y) / gap) * moved;
        walkingNow = false;
      } else {
        /* Start at the far line and walk until the near line. */
        const limit = walkingNow ? stopNear : startNear;
        if (gap > limit) {
          moved = Math.min(gap, pace * dt);
          point.x += ((goal.x - point.x) / gap) * moved;
          point.y += ((goal.y - point.y) / gap) * moved;
        }
        walkingNow = gap > limit;
      }
      const remaining = Math.max(0, gap - moved);

      /* Take the hover pose only when the penguin reaches its spot. */
      const posed = attached && (posedFor === hoverEl || remaining <= stopNear + 0.5);
      if (posed) {
        if (posedFor !== hoverEl) {
          posedFor = hoverEl;
          setPoseOnce(poseFor.pose);
        }
        node.style.setProperty("--scale", scale.toFixed(3));
        node.style.setProperty("--tilt", spot.tilt.toFixed(1));
        node.style.setProperty("--clip", spot.clip || "none");
        setFlipOnce(spot.flip);
        setMoodOnce(spot.mood);
        setBusyOnce(
          Boolean(hoverEl.closest('[aria-busy="true"]')) ||
            hoverEl.matches(":disabled"),
        );
      } else {
        posedFor = null;
        setPoseOnce("free");
        setFlipOnce(false);
        setBusyOnce(false);
        setMoodOnce("calm");
        node.style.setProperty("--scale", "1");
        node.style.setProperty("--tilt", "0");
        node.style.setProperty("--clip", "none");
      }

      const walkSpeed = moved / dt;
      /* The walk loop follows the real speed: slower steps or faster steps. */
      const slow = clamp(
        WALK_SPEED / Math.max(walkSpeed, 1),
        WALK_SLOW_MIN,
        WALK_SLOW_MAX,
      );
      if (Math.abs(slow - walkSlowNow) > 0.05) {
        walkSlowNow = slow;
        node.style.setProperty("--walk-slow", slow.toFixed(3));
      }

      node.style.transform = `translate3d(${point.x}px, ${point.y}px, 0)`;
      arrow.style.transform = `translate3d(${target.x}px, ${target.y}px, 0)`;

      const dozing = !hovering && now - lastMove > SLEEP_AFTER;
      const stepping =
        moved > 0.3 && !gliding && !(attached && posedFor === hoverEl);
      if (stepping) walkHoldUntil = now + WALK_HOLD;
      /* Pause the walk frames while the penguin waits, so it does not restart. */
      node.classList.toggle(styles.paused, !stepping);
      const holding = !stepping && !posed && !waiting && now < walkHoldUntil;
      const walkMode = stepping || holding;
      const nextMode = walkMode
        ? "walk"
        : hovering
          ? "hover"
          : waiting
            ? "idle"
            : dozing
              ? "sleep"
              : "idle";
      if (walkShown && !walkMode && nextMode === "idle") startSettle();
      if (walkMode) stopSettle();
      walkShown = walkMode;
      setModeOnce(nextMode);
      /* No frames while the tab is hidden. The loop waits for the tab. */
      frame = document.hidden ? 0 : window.requestAnimationFrame(tick);
    };

    /* Stop the loop when the tab hides, and start again when it shows. */
    const onVisibility = () => {
      if (document.hidden) {
        window.cancelAnimationFrame(frame);
        frame = 0;
        stopSettle();
      } else if (!frame) {
        lastTick = performance.now();
        lastMove = performance.now();
        wakeAt = 0;
        frame = window.requestAnimationFrame(tick);
      }
    };

    frame = document.hidden ? 0 : window.requestAnimationFrame(tick);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("dll-penguin", onStatus);
    document.addEventListener("pointerleave", onLeave);
    document.addEventListener("pointerenter", onEnter);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(clickTimer);
      window.clearTimeout(reactionTimer);
      window.clearTimeout(whimTimer);
      settleAnims.forEach((anim) => anim.cancel());
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("dll-penguin", onStatus);
      document.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("pointerenter", onEnter);
      html.classList.remove(styles.nativeHidden);
    };
  }, [active]);

  if (!active) return null;

  const mood = reaction || baseMood;

  const stageClass = [
    styles.stage,
    POSE_CLASS[pose],
    MOOD_CLASS[mood],
    WHIM_CLASS[whim] || "",
    busy || reaction === "loading" ? styles.busy : "",
    mode === "idle" ? styles.idle : "",
    mode === "walk" ? styles.walk : "",
    mode === "sleep" ? styles.sleep : "",
    flip ? styles.flip : "",
    TRICK_CLASS[trick] || "",
    visible ? styles.visible : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
    <div className={styles.cursor} ref={cursorRef} aria-hidden="true">
      <svg viewBox="0 0 18 22" focusable="false">
        <path
          d="M2 2 2 17.2 6.3 13 9 19.6 11.7 18.4 9 11.9 14.6 11.5 Z"
          fill="#fbfdff"
          stroke="#1b2136"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    </div>
    <div className={styles.root} ref={nodeRef} aria-hidden="true">
      <div className={stageClass}>
        <div className={styles.body}>
          <div className={styles.hop}>
            <svg className={styles.penguin} viewBox="0 0 34 40" focusable="false">
              <defs>
                <radialGradient id="penguBody" cx="34%" cy="22%" r="82%">
                  <stop offset="0%" stopColor="#6b7694" />
                  <stop offset="48%" stopColor="#3b4463" />
                  <stop offset="100%" stopColor="#1b2136" />
                </radialGradient>
                <radialGradient id="penguBelly" cx="40%" cy="24%" r="82%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="68%" stopColor="#f3f6fa" />
                  <stop offset="100%" stopColor="#d3dbe7" />
                </radialGradient>
                <linearGradient id="penguBeak" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f6c592" />
                  <stop offset="55%" stopColor="#e59b5c" />
                  <stop offset="100%" stopColor="#c4743a" />
                </linearGradient>
                <linearGradient id="penguFoot" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f4c79b" />
                  <stop offset="100%" stopColor="#cc8a48" />
                </linearGradient>
                <radialGradient id="penguGround" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(27, 33, 54, 0.38)" />
                  <stop offset="62%" stopColor="rgba(27, 33, 54, 0.16)" />
                  <stop offset="100%" stopColor="rgba(27, 33, 54, 0)" />
                </radialGradient>
                <radialGradient id="penguShade" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(15, 20, 36, 0)" />
                  <stop offset="62%" stopColor="rgba(15, 20, 36, 0)" />
                  <stop offset="100%" stopColor="rgba(15, 20, 36, 0.55)" />
                </radialGradient>
                <linearGradient id="penguShine" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="rgba(255, 255, 255, 0.6)" />
                  <stop offset="70%" stopColor="rgba(255, 255, 255, 0)" />
                </linearGradient>
              </defs>

              <ellipse className={styles.shadow} cx="17" cy="37.2" rx="11.5" ry="3.6" fill="url(#penguGround)" />

              <g>
                <ellipse className={styles.footLeft} cx="12.4" cy="34.4" rx="3.6" ry="1.9" fill="url(#penguFoot)" />
                <ellipse className={styles.footRight} cx="21.6" cy="34.4" rx="3.6" ry="1.9" fill="url(#penguFoot)" />

                <g className={styles.flipperLeft}>
                  <ellipse cx="6.1" cy="23.4" rx="2.5" ry="6.2" transform="rotate(12 6.1 23.4)" fill="url(#penguBody)" />
                  <ellipse cx="6.6" cy="22.4" rx="1" ry="4.4" transform="rotate(12 6.6 22.4)" fill="url(#penguShine)" opacity="0.5" />
                </g>
                <g className={styles.flipperRight}>
                  <ellipse cx="27.9" cy="23.4" rx="2.5" ry="6.2" transform="rotate(-12 27.9 23.4)" fill="url(#penguBody)" />
                  <ellipse cx="27.4" cy="22.4" rx="1" ry="4.4" transform="rotate(-12 27.4 22.4)" fill="url(#penguShine)" opacity="0.5" />
                </g>

                <ellipse cx="17" cy="21" rx="11" ry="13" fill="url(#penguBody)" />
                <ellipse cx="17" cy="21" rx="11" ry="13" fill="url(#penguShade)" />
                <ellipse cx="12.2" cy="11.6" rx="4.6" ry="3.1" transform="rotate(-26 12.2 11.6)" fill="url(#penguShine)" opacity="0.75" />
                <path
                  d="M7.7 13.4c-1.5 5.2-1.1 11 1.5 15.2"
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.34)"
                  strokeWidth="1.1"
                  strokeLinecap="round"
                />

                <ellipse cx="17" cy="22.4" rx="7.6" ry="9.3" fill="url(#penguBelly)" />
                <ellipse cx="17" cy="27.6" rx="5.6" ry="3.2" fill="rgba(120, 133, 160, 0.22)" />
                <ellipse cx="14.6" cy="17.4" rx="3.2" ry="4.2" fill="url(#penguShine)" opacity="0.55" />

                <ellipse className={styles.blush} cx="11.4" cy="20.6" rx="1.6" ry="1.1" />
                <ellipse className={styles.blush} cx="22.6" cy="20.6" rx="1.6" ry="1.1" />

                <g>
                  <g className={styles.eyes}>
                    <circle className={styles.pupil} cx="14" cy="17.2" r="1.75" />
                    <circle className={styles.pupil} cx="20" cy="17.2" r="1.75" />
                    <circle className={styles.glint} cx="13.4" cy="16.6" r="0.6" />
                    <circle className={styles.glint} cx="19.4" cy="16.6" r="0.6" />
                  </g>
                  {/* Happy: the eyes close into two smiles. */}
                  <g className={styles.happyEyes}>
                    <path d="M12.2 17.6q1.8-2 3.6 0" fill="none" stroke="#1b2136" strokeWidth="1.2" strokeLinecap="round" />
                    <path d="M18.2 17.6q1.8-2 3.6 0" fill="none" stroke="#1b2136" strokeWidth="1.2" strokeLinecap="round" />
                  </g>
                  {/* Worried brows show a small problem. */}
                  <g className={styles.brows}>
                    <path d="M12.2 14.4 15.6 15.2" stroke="#1b2136" strokeWidth="1" strokeLinecap="round" />
                    <path d="M21.8 14.4 18.4 15.2" stroke="#1b2136" strokeWidth="1" strokeLinecap="round" />
                  </g>
                </g>

                <path d="M14.4 19.6 17 20.5 19.6 19.6 17 22.6 Z" fill="url(#penguBeak)" />
                <path d="M15.4 20.6 17 21.1 18.6 20.6 17 22.4 Z" fill="rgba(150, 82, 34, 0.35)" />
                <ellipse className={styles.beakOpen} cx="17" cy="21.6" rx="1.5" ry="1.9" fill="#a95f31" />

                <g>
                  <path d="M12.6 30.6 17 36 21.4 30.6 Z" fill="url(#penguBody)" />
                  <path d="M14.8 31.6 17 34.6 19.2 31.6 Z" fill="url(#penguShine)" opacity="0.35" />
                </g>

                {/* Extras for the reactions. */}
                <g className={styles.sparkles}>
                  <path d="M27 12.5 28 15 30.5 16 28 17 27 19.5 26 17 23.5 16 26 15 Z" />
                  <path d="M7 20 7.7 21.8 9.5 22.5 7.7 23.2 7 25 6.3 23.2 4.5 22.5 6.3 21.8 Z" />
                </g>
                <ellipse className={styles.sweat} cx="24.6" cy="18.4" rx="1" ry="1.5" />
                <ellipse
                  className={styles.busyRing}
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
              <g className={styles.zzz}>
                <text className={styles.zzzOne} x="23" y="13">z</text>
                <text className={styles.zzzTwo} x="25.5" y="9">z</text>
                <text className={styles.zzzThree} x="28" y="5">z</text>
              </g>
            </svg>
          </div>
        </div>
      </div>
    </div>
    </>
  );
}

import { useEffect, useRef, useState } from "react";
import cursor from "./PenguinCursor.module.css";
import styles from "./PenguinMobile.module.css";
import { TAP_TRICKS, TRICK_CLASS, pickTrick } from "./penguinTricks";

/* Elements the penguin can react to. */
const INTERACTIVE =
  'a, button, [role="button"], input, textarea, select, label, summary';

/* How long the screen must stay still before the penguin sleeps. */
const SLEEP_AFTER = 5500;

/* Steady walking pace in pixels per second. */
const WALK_SPEED = 520;
/* The walk loop can slow down or speed up inside these limits. */
const WALK_SLOW_MIN = 0.8;
const WALK_SLOW_MAX = 1.6;
/* It starts to walk at the far line and stops at the near line. */
const START_NEAR = 4;
const STOP_NEAR = 1.5;
/* The penguin rests this many pixels above the bottom of the screen. */
const BOTTOM_OFFSET = 66;

/* Small things the penguin does now and then when nothing happens. */
const WHIMS = ["look", "stretch", "peck", "bounce"];

/* Fun poses for the picture in the hero. Each turn takes the next one. */
const HERO_POSES = ["behind", "big", "side", "dance", "sleep"];

/* The picture poses use their own size. */
const HERO_SCALE = {
  behind: 1.05,
  big: 1.55,
  side: 1,
  dance: 1.05,
  sleep: 0.95,
};

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/* Puts the penguin on a spot of the hero picture. */
function heroSpot(pose, r, vw, vh) {
  const scale = HERO_SCALE[pose] ?? 1;
  let x;
  let y;
  let flip = false;
  let mood = "calm";

  switch (pose) {
    case "behind":
      /* Half of the body slips behind the picture edge. */
      x = r.left + 6 * scale;
      y = r.top + r.height * 0.64;
      break;
    case "big":
      /* Stand tall in the middle of the picture. */
      x = r.left + r.width * 0.5;
      y = r.top + r.height * 0.58;
      mood = "happy";
      break;
    case "side":
      /* Step out to the right side of the picture. */
      x = r.right + 14 * scale;
      y = r.bottom - 12 * scale;
      flip = true;
      break;
    case "dance":
      /* Dance on the picture. */
      x = r.left + r.width * 0.34;
      y = r.top + r.height * 0.44;
      mood = "happy";
      break;
    default:
      /* Sleep on the top edge of the picture. */
      x = r.right - 18 * scale;
      y = r.top - 8;
      mood = "sleepy";
  }

  return {
    x: clamp(x, 22, vw - 22),
    y: clamp(y, 32, vh - 22),
    flip,
    mood,
    scale,
  };
}

const POSE_CLASS = {
  free: "",
  sit: cursor.poseSit,
  stand: cursor.poseStand,
  cling: cursor.poseCling,
  hug: cursor.poseHug,
  peek: cursor.posePeek,
  lean: cursor.poseLean,
  sleep: cursor.poseSleep,
  dangle: cursor.poseDangle,
  pop: cursor.posePop,
  behind: cursor.poseBehind,
  big: cursor.poseBig,
  side: cursor.poseSide,
  dance: cursor.poseDance,
};

const MOOD_CLASS = {
  calm: "",
  happy: cursor.moodHappy,
  surprised: cursor.moodSurprised,
  sleepy: cursor.moodSleepy,
  success: cursor.moodSuccess,
  oops: cursor.moodOops,
};

const WHIM_CLASS = {
  look: cursor.whimLook,
  stretch: cursor.whimStretch,
  peck: cursor.whimPeck,
  bounce: cursor.whimBounce,
};

/**
 * A penguin for phones and tablets.
 * It hops to each tap, waddles along the bottom edge when the page scrolls,
 * plays on the hero picture, and sleeps when the screen is still.
 * It shows only on touch screens and never blocks a tap.
 */
export default function PenguinMobile({ enabled = true }) {
  const nodeRef = useRef(null);
  const [supported, setSupported] = useState(false);
  const [pose, setPose] = useState("free");
  const [baseMood, setBaseMood] = useState("calm");
  const [reaction, setReaction] = useState("");
  const [flip, setFlip] = useState(false);
  const [whim, setWhim] = useState("");
  const [trick, setTrick] = useState("");
  const [visible, setVisible] = useState(false);
  const [walking, setWalking] = useState(false);
  const [sleeping, setSleeping] = useState(false);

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
    const node = nodeRef.current;
    if (!node) return undefined;

    const baseScale = window.innerWidth < 480 ? 0.9 : 0.95;
    /* The bottom rest spot. It eases to the new height, so the phone address
       bar does not move the target at once. */
    let bottomY = window.innerHeight - BOTTOM_OFFSET;
    const point = {
      x: window.innerWidth * 0.8,
      y: bottomY,
    };
    const target = { ...point };
    let edgeX = point.x;

    let poseNow = "free";
    let moodNow = "calm";
    let flipNow = false;
    let whimNow = "";
    let trickNow = "";
    let lastTrick = "";
    let walkNow = false;
    let sleepNow = false;
    let reactionUntil = 0;
    let lastAction = performance.now();
    let nextWhim = performance.now() + 4500;
    let nextHero = performance.now() + 6500;
    let tapUntil = 0;
    let heroUntil = 0;
    let heroTurn = 0;
    let heroEl = null;
    let lastScroll = window.scrollY;
    let lastTick = performance.now();
    let walkSlowNow = 1;
    let walkingNow = false;
    let frame = 0;
    let instantTimer = 0;
    let reactionTimer = 0;
    let clickTimer = 0;
    let whimTimer = 0;

    node.style.setProperty("--scale", baseScale.toFixed(3));
    node.style.setProperty("--tilt", "0");
    node.style.setProperty("--clip", "none");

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
    const setTrickOnce = (next) => {
      if (next === trickNow) return;
      trickNow = next;
      setTrick(next);
    };
    /* A tap starts one random trick. It is never the same trick twice. */
    const tapTrick = () => {
      const { name, ms } = pickTrick(TAP_TRICKS, lastTrick);
      lastTrick = name;
      window.clearTimeout(clickTimer);
      /* Clear first, so the same trick can play again later. */
      setTrickOnce(name);
      clickTimer = window.setTimeout(() => setTrickOnce(""), ms);
    };
    const setWalkOnce = (next) => {
      if (next === walkNow) return;
      walkNow = next;
      setWalking(next);
    };
    const setSleepOnce = (next) => {
      if (next === sleepNow) return;
      sleepNow = next;
      setSleeping(next);
    };

    /* A short feeling from outside or from a tap. */
    const flash = (name, ms) => {
      setReaction(name);
      reactionUntil = performance.now() + ms;
      window.clearTimeout(reactionTimer);
      reactionTimer = window.setTimeout(() => setReaction(""), ms);
    };

    const onStatus = (event) => {
      const status = event?.detail?.status;
      if (status === "success") flash("success", 1600);
      else if (status === "error") flash("oops", 1900);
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
            flash("oops", 1900);
          } else if (
            added.matches('[role="status"], [data-penguin="success"]') ||
            added.querySelector('[role="status"]')
          ) {
            flash("success", 1600);
          }
        });
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });

    /* Moves the penguin onto the hero picture with the next fun pose. */
    const showHero = (el) => {
      const rect = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (rect.width < 20 || rect.bottom < 40 || rect.top > vh - 40) return false;
      const poseName = HERO_POSES[heroTurn % HERO_POSES.length];
      heroTurn += 1;
      const spot = heroSpot(poseName, rect, vw, vh);
      heroEl = el;
      heroUntil = performance.now() + 3200;
      tapUntil = 0;
      setPoseOnce(poseName);
      setFlipOnce(spot.flip);
      setMoodOnce(spot.mood);
      node.style.setProperty("--scale", spot.scale.toFixed(3));
      node.style.setProperty("--tilt", "0");
      target.x = spot.x;
      target.y = spot.y;
      return true;
    };

    const onTap = (event) => {
      const now = performance.now();
      lastAction = now;
      setVisible(true);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const x = clamp(event.clientX, 30, vw - 30);
      const y = clamp(event.clientY, 40, vh - 40);
      const el = event.target instanceof Element ? event.target : null;
      const picture = el ? el.closest("[data-penguin-picture]") : null;
      const hit = el ? el.closest(INTERACTIVE) : null;

      tapTrick();

      if (picture && showHero(picture)) {
        flash("happy", 900);
        return;
      }

      heroEl = null;
      heroUntil = 0;
      node.style.setProperty("--scale", baseScale.toFixed(3));
      node.style.setProperty("--tilt", "0");
      setPoseOnce("free");
      target.x = x;
      target.y = y;
      tapUntil = now + 1900;
      edgeX = x;
      setFlipOnce(x < point.x);
      flash(hit ? "happy" : "surprised", 950);
    };

    /* Scrolling makes the penguin waddle along the bottom edge. */
    const onScroll = () => {
      const now = performance.now();
      lastAction = now;
      setVisible(true);
      const y = window.scrollY;
      const dy = y - lastScroll;
      lastScroll = y;
      if (Math.abs(dy) < 2) return;
      if (heroEl && now < heroUntil) return;
      const vw = window.innerWidth;
      edgeX = clamp(edgeX + clamp(dy * 0.45, -110, 110), 34, vw - 34);
      tapUntil = 0;
      setFlipOnce(dy < 0);
    };

    const onResize = () => {
      const vw = window.innerWidth;
      edgeX = clamp(edgeX, 34, vw - 34);
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTick) / 1000));
      lastTick = now;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      /* Ease the bottom rest spot to the current screen height. */
      bottomY += (vh - BOTTOM_OFFSET - bottomY) * 0.08;

      /* Keep the penguin on the picture while the page moves. */
      if (heroEl && now < heroUntil) {
        if (heroEl.isConnected) {
          const rect = heroEl.getBoundingClientRect();
          if (rect.width > 20) {
            const spot = heroSpot(poseNow, rect, vw, vh);
            target.x = spot.x;
            target.y = spot.y;
          }
        } else {
          heroUntil = 0;
        }
      } else if (heroEl) {
        heroEl = null;
        heroUntil = 0;
        nextHero = now + 6500;
        setPoseOnce("free");
        setFlipOnce(false);
        setMoodOnce("calm");
        node.style.setProperty("--scale", baseScale.toFixed(3));
        node.style.setProperty("--tilt", "0");
        target.x = clamp(edgeX, 34, vw - 34);
        target.y = bottomY;
      }

      const inHero = Boolean(heroEl && now < heroUntil);

      /* After a tap, walk back to the bottom edge. */
      if (!inHero && now > tapUntil) {
        target.x = clamp(edgeX, 34, vw - 34);
        target.y = bottomY;
      }

      /* Now and then, visit the hero picture. */
      if (!inHero && now > nextHero && now - lastAction < SLEEP_AFTER) {
        const pic = document.querySelector("[data-penguin-picture]");
        if (pic && showHero(pic)) {
          nextHero = now + 8500;
          setSleepOnce(false);
        } else {
          nextHero = now + 1800;
        }
      }

      if (reactionUntil && now > reactionUntil) {
        reactionUntil = 0;
        setReaction("");
      }

      /* Walk to the spot at a steady pace with time, like the mouse penguin. */
      const gap = Math.hypot(target.x - point.x, target.y - point.y);
      const limit = walkingNow ? STOP_NEAR : START_NEAR;
      let moved = 0;
      if (gap > limit) {
        moved = Math.min(gap, WALK_SPEED * dt);
        point.x += ((target.x - point.x) / gap) * moved;
        point.y += ((target.y - point.y) / gap) * moved;
      }
      walkingNow = gap > limit;
      node.style.transform = `translate3d(${point.x}px, ${point.y}px, 0)`;

      /* The waddle follows the real speed: slower steps or faster steps. */
      const walkSpeed = moved / dt;
      const slow = clamp(
        WALK_SPEED / Math.max(walkSpeed, 1),
        WALK_SLOW_MIN,
        WALK_SLOW_MAX,
      );
      if (Math.abs(slow - walkSlowNow) > 0.05) {
        walkSlowNow = slow;
        node.style.setProperty("--walk-slow", slow.toFixed(3));
      }

      const resting =
        !inHero && now > tapUntil && now - lastAction > SLEEP_AFTER;
      setWalkOnce(!inHero && !resting && moved > 0.3);
      setSleepOnce(resting);
      if (resting) {
        setWhimOnce("");
        setMoodOnce("sleepy");
      } else if (!inHero && moodNow === "sleepy") {
        setMoodOnce("calm");
      }

      /* Small fun moves while the visitor reads. */
      if (!resting && !inHero && !reactionUntil && now > nextWhim) {
        setWhimOnce(WHIMS[Math.floor(Math.random() * WHIMS.length)]);
        window.clearTimeout(whimTimer);
        whimTimer = window.setTimeout(() => setWhimOnce(""), 1500);
        nextWhim = now + 5000 + Math.random() * 4000;
      }

      /* No frames while the tab is hidden. The loop waits for the tab. */
      frame = document.hidden ? 0 : window.requestAnimationFrame(tick);
    };

    /* Stop the loop when the tab hides, and start again when it shows. */
    const onVisibility = () => {
      if (document.hidden) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      } else if (!frame) {
        lastAction = performance.now();
        lastTick = performance.now();
        lastScroll = window.scrollY;
        frame = window.requestAnimationFrame(tick);
      }
    };

    /* Say hello with a small hop on the first visit. */
    instantTimer = window.setTimeout(() => {
      setVisible(true);
      window.clearTimeout(clickTimer);
      setTrickOnce("hop");
      flash("happy", 900);
      clickTimer = window.setTimeout(() => setTrickOnce(""), 700);
    }, 450);

    frame = document.hidden ? 0 : window.requestAnimationFrame(tick);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pointerdown", onTap, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("dll-penguin", onStatus);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(instantTimer);
      window.clearTimeout(clickTimer);
      window.clearTimeout(reactionTimer);
      window.clearTimeout(whimTimer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointerdown", onTap);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("dll-penguin", onStatus);
    };
  }, [active]);

  if (!active) return null;

  const mood = reaction || baseMood;

  const stageClass = [
    cursor.stage,
    cursor.visible,
    POSE_CLASS[pose],
    MOOD_CLASS[mood],
    WHIM_CLASS[whim] || "",
    reaction === "loading" ? cursor.busy : "",
    sleeping ? cursor.sleep : "",
    walking ? cursor.walk : "",
    flip ? cursor.flip : "",
    TRICK_CLASS[trick] || "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={styles.root} ref={nodeRef} aria-hidden="true">
      <div className={stageClass}>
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
                  {/* Happy: the eyes close into two smiles. */}
                  <g className={cursor.happyEyes}>
                    <path d="M12.2 17.6q1.8-2 3.6 0" fill="none" stroke="#1b2136" strokeWidth="1.2" strokeLinecap="round" />
                    <path d="M18.2 17.6q1.8-2 3.6 0" fill="none" stroke="#1b2136" strokeWidth="1.2" strokeLinecap="round" />
                  </g>
                  {/* Worried brows show a small problem. */}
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

                {/* Extras for the reactions. */}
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
    </div>
  );
}

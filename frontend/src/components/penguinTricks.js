import styles from "./PenguinCursor.module.css";

/*
 * One list of penguin tricks for the mouse click and the touch tap.
 * The trick frames live in PenguinCursor.module.css.
 * To add a trick: add its name and time here, and add its class and frames in the CSS.
 */

export const TRICK_CLASS = {
  hop: styles.trickHop,
  grow: styles.trickGrow,
  shrink: styles.trickShrink,
  twirl: styles.trickTwirl,
  flip: styles.trickFlip,
  rainbow: styles.trickRainbow,
  party: styles.trickParty,
  jelly: styles.trickJelly,
  wiggle: styles.trickWiggle,
  zoom: styles.trickZoom,
  fade: styles.trickFade,
};

/* Name and time in milliseconds of each trick. */
const ALL_TRICKS = [
  { name: "hop", ms: 620 },
  { name: "grow", ms: 1200 },
  { name: "shrink", ms: 1000 },
  { name: "twirl", ms: 800 },
  { name: "flip", ms: 1000 },
  { name: "rainbow", ms: 2100 },
  { name: "party", ms: 1800 },
  { name: "jelly", ms: 900 },
  { name: "wiggle", ms: 900 },
  { name: "zoom", ms: 800 },
  { name: "fade", ms: 1200 },
];

/* The touch penguin uses this smaller set. */
const TAP_NAMES = ["hop", "grow", "rainbow", "twirl"];

/* Mouse click tricks: all of them. */
export const CLICK_TRICKS = ALL_TRICKS.map((trick) => ({
  ...trick,
  className: TRICK_CLASS[trick.name],
}));

/* Touch tap tricks: only the names in TAP_NAMES. */
export const TAP_TRICKS = CLICK_TRICKS.filter((trick) =>
  TAP_NAMES.includes(trick.name),
);

/* Pick a random trick, never the same as the last one. */
export function pickTrick(list, last) {
  const choices = list.filter((trick) => trick.name !== last);
  return choices[Math.floor(Math.random() * choices.length)];
}

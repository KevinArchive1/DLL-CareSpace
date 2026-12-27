import styles from "./Icon.module.css";

/**
 * Draws one SVG icon from /assets/icons. The shape is used as a mask, so the
 * icon always takes the current text colour.
 */
export default function Icon({ name, size = 20, className = "", label }) {
  const url = `url("/assets/icons/${name}.svg")`;

  return (
    <span
      className={`${styles.icon} ${className}`.trim()}
      style={{
        width: size,
        height: size,
        maskImage: url,
        WebkitMaskImage: url,
      }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : "true"}
    />
  );
}

import Icon from "./Icon";
import ui from "../styles/ui.module.css";

/**
 * One shared block for empty lists, loading data, and failed loads.
 * kind: "empty" (default), "loading", or "error".
 */
export default function StateMessage({
  kind = "empty",
  icon,
  title,
  hint,
  onRetry,
  retryLabel = "Try again",
}) {
  if (kind === "loading") {
    return (
      <div className={ui.stateBlock} role="status">
        <span className={ui.spinner} aria-hidden="true" />
        <p>{title || "Loading..."}</p>
      </div>
    );
  }

  const isError = kind === "error";
  return (
    <div className={ui.stateBlock} role={isError ? "alert" : undefined}>
      <span
        className={`${ui.stateIcon} ${isError ? ui.stateIconError : ""}`}
        aria-hidden="true"
      >
        <Icon name={icon || (isError ? "alert-triangle" : "sparkle")} size={22} />
      </span>
      <p>{title || (isError ? "Something went wrong." : "Nothing here yet.")}</p>
      {hint && <p className={ui.stateHint}>{hint}</p>}
      {isError && onRetry && (
        <button
          type="button"
          className={`${ui.btn} ${ui.btnSecondary} ${ui.btnSmall}`}
          onClick={onRetry}
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}

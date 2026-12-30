import { COURSES } from "../data/courses";
import ui from "../styles/ui.module.css";
import styles from "./CoursePicker.module.css";

/* Checkboxes for the courses a consultant advises on. */
export default function CoursePicker({
  idPrefix,
  selected = [],
  onToggle,
  hint,
  error = "",
}) {
  return (
    <fieldset className={styles.fieldset}>
      <legend className={ui.label}>Courses you can advise on</legend>
      {hint && <p className={styles.hint}>{hint}</p>}
      <div className={styles.grid}>
        {COURSES.map((code) => (
          <label key={code} className={styles.option}>
            <input
              id={`${idPrefix}-${code}`}
              type="checkbox"
              checked={selected.includes(code)}
              onChange={() => onToggle(code)}
            />
            <span className={styles.code}>{code}</span>
          </label>
        ))}
      </div>
      <p className={styles.count}>
        {selected.length === 0
          ? "No courses picked yet. Students will still see you, without a course match."
          : `Picked: ${selected.join(", ")}`}
      </p>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}

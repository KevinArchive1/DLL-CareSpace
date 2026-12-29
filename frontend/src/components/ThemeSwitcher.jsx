import Icon from "./Icon";
import { useTheme } from "../context/ThemeContext";
import styles from "./ThemeSwitcher.module.css";

const OPTIONS = [
  { value: "auto", label: "Auto", icon: "device" },
  { value: "light", label: "Light", icon: "sun" },
  { value: "dark", label: "Dark", icon: "moon" },
];

export default function ThemeSwitcher() {
  const { preference, setPreference } = useTheme();

  return (
    <div className={styles.wrap}>
      <span className={styles.caption}>Appearance</span>
      <div className={styles.group} role="group" aria-label="Appearance">
        {OPTIONS.map((option) => {
          const active = preference === option.value;
          return (
            <button
              key={option.value}
              type="button"
              className={`${styles.option} ${active ? styles.active : ""}`}
              aria-pressed={active ? "true" : "false"}
              onClick={() => setPreference(option.value)}
            >
              <Icon name={option.icon} size={16} className={styles.icon} />
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

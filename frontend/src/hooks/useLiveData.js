import { useCallback, useEffect, useState } from "react";

/**
 * Calls load() now, then again on a timer and when the tab or window becomes
 * active. Timer calls pause while the tab is hidden. Only one call runs at a time.
 * The first call gets silent=false. Timer and focus calls get silent=true, so
 * pages can skip error banners and form prompts during a quiet refresh.
 * Returns loading (true until the first call settles) and reload() to try again.
 */
export default function useLiveData(load, intervalMs = 8000) {
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => {
    setLoading(true);
    setReloadKey((count) => count + 1);
  }, []);

  useEffect(() => {
    let active = true;
    let busy = false;

    const run = async (silent) => {
      if (!active || busy) return;
      busy = true;
      try {
        await load(silent);
      } finally {
        busy = false;
        if (active && !silent) setLoading(false);
      }
    };
    const onActive = () => {
      if (document.visibilityState === "visible") run(true);
    };

    run(false);
    // Skip timer polls while the tab is hidden. A poll runs as soon as it is visible again.
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") run(true);
    }, intervalMs);
    window.addEventListener("focus", onActive);
    document.addEventListener("visibilitychange", onActive);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", onActive);
      document.removeEventListener("visibilitychange", onActive);
    };
  }, [load, intervalMs, reloadKey]);

  return { loading, reload };
}

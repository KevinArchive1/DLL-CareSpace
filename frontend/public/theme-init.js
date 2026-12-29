(function () {
  var STORAGE_KEY = "dll_carespace_theme";
  var preference = "auto";

  try {
    var stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "auto") {
      preference = stored;
    }
  } catch (e) {
    /* Private mode or blocked storage: fall back to Auto. */
  }

  var theme = preference;
  if (theme === "auto") {
    try {
      theme =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    } catch (e) {
      theme = "light";
    }
  }

  document.documentElement.setAttribute("data-theme", theme);

  try {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", theme === "dark" ? "#131a28" : "#fbf8f4");
    }
  } catch (e) {
    /* Browser chrome tint is non-critical. */
  }
})();

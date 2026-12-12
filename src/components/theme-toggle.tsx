import { faMoon, faSun } from "@fortawesome/free-solid-svg-icons";
import { useLayoutEffect, useState } from "react";
import { applyTheme, savedThemeIsDark, STORAGE_KEY } from "../lib/theme";
import { Icon } from "./icon";

export function ThemeToggle() {
  // Match the prerendered button until the layout effect runs.
  const [isDark, setIsDark] = useState(true);
  useLayoutEffect(() => {
    function syncTheme(event?: StorageEvent) {
      if (event && event.key !== STORAGE_KEY && event.key !== null) return;
      const current = document.documentElement.classList.contains("dark");
      let dark: boolean;
      try {
        if (event && event.storageArea !== localStorage) return;
        // Another tab can change the preference before React subscribes.
        dark = savedThemeIsDark();
      } catch {
        dark = current;
      }
      if (dark !== current) applyTheme(dark);
      setIsDark(dark);
    }

    window.addEventListener("storage", syncTheme);
    syncTheme();
    return () => window.removeEventListener("storage", syncTheme);
  }, []);

  function toggleTheme() {
    const next = !document.documentElement.classList.contains("dark");
    applyTheme(next);
    setIsDark(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
    } catch (error) {
      console.warn("theme-toggle: could not save preference:", error);
    }
  }

  return (
    <button
      className="theme-toggle"
      type="button"
      aria-label="Dark mode"
      aria-pressed={isDark}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={toggleTheme}
    >
      <Icon icon={faSun} className="icon sun" />
      <Icon icon={faMoon} className="icon moon" />
      <span className="thumb" aria-hidden="true" />
    </button>
  );
}

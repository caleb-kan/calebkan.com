import { applyTheme, savedThemeIsDark } from "./lib/theme";

// This classic script runs before the body or the theme switch exists.
let isDark = true;
try {
  isDark = savedThemeIsDark();
} catch (error) {
  console.warn("theme-boot: localStorage unavailable:", error);
}
applyTheme(isDark);

export const STORAGE_KEY = "card-theme";
const DARK_COLOR = "#0b0b0b";
const LIGHT_COLOR = "#ffffff";

export function savedThemeIsDark(): boolean {
  return localStorage.getItem(STORAGE_KEY) !== "light";
}

export function applyTheme(isDark: boolean): void {
  document.documentElement.classList.toggle("dark", isDark);
  document
    .querySelector('meta[name="color-scheme"]')
    ?.setAttribute("content", isDark ? "dark" : "light");
  let themeColor = document.querySelector('meta[name="theme-color"]');
  if (!themeColor) {
    themeColor = document.createElement("meta");
    themeColor.setAttribute("name", "theme-color");
    document.head.appendChild(themeColor);
  }
  themeColor.setAttribute("content", isDark ? DARK_COLOR : LIGHT_COLOR);
}

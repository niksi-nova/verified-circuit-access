export const THEME_STORAGE_KEY = "braille-press:theme";

export const THEMES = [
  "braille-press",
  "night-press",
  "yellow-on-black",
  "blue-daylight",
  "calm-cream",
] as const;

export type Theme = (typeof THEMES)[number];

export const THEME_LABELS: Record<Theme, string> = {
  "braille-press": "Braille press",
  "night-press": "Night press",
  "yellow-on-black": "Yellow on black",
  "blue-daylight": "Blue daylight",
  "calm-cream": "Calm cream",
};

export const DEFAULT_THEME: Theme = "braille-press";

function isTheme(value: string | null): value is Theme {
  return value !== null && (THEMES as readonly string[]).includes(value);
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // localStorage unavailable (private mode, blocked storage); theme
    // still applies for this page load via the DOM attribute.
  }
}

export function readStoredTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(stored) ? stored : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

/** Inlined verbatim into a <script> tag by ThemeInitScript; must not
 * reference any module-scope binding (it runs before hydration, outside
 * this module's scope). Kept here only so both copies can be compared. */
export const THEME_INIT_SOURCE = `
(function () {
  try {
    var stored = window.localStorage.getItem("${THEME_STORAGE_KEY}");
    var known = ${JSON.stringify(THEMES)};
    if (known.indexOf(stored) !== -1) {
      document.documentElement.setAttribute("data-theme", stored);
    }
  } catch (e) {}
})();
`;

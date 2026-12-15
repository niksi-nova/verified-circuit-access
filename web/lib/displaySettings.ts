export const DISPLAY_SETTINGS_STORAGE_KEY = "braille-press:display-settings";

export const TEXT_SIZES = ["standard", "large", "x-large"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

export const SPACINGS = ["standard", "relaxed"] as const;
export type Spacing = (typeof SPACINGS)[number];

export const MOTIONS = ["system", "reduced"] as const;
export type Motion = (typeof MOTIONS)[number];

export interface DisplaySettings {
  textSize: TextSize;
  spacing: Spacing;
  motion: Motion;
}

export const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  textSize: "standard",
  spacing: "standard",
  motion: "system",
};

function isTextSize(value: unknown): value is TextSize {
  return typeof value === "string" && (TEXT_SIZES as readonly string[]).includes(value);
}

function isSpacing(value: unknown): value is Spacing {
  return typeof value === "string" && (SPACINGS as readonly string[]).includes(value);
}

function isMotion(value: unknown): value is Motion {
  return typeof value === "string" && (MOTIONS as readonly string[]).includes(value);
}

function sanitize(value: unknown): DisplaySettings {
  if (typeof value !== "object" || value === null) return DEFAULT_DISPLAY_SETTINGS;
  const record = value as Record<string, unknown>;
  return {
    textSize: isTextSize(record.textSize) ? record.textSize : DEFAULT_DISPLAY_SETTINGS.textSize,
    spacing: isSpacing(record.spacing) ? record.spacing : DEFAULT_DISPLAY_SETTINGS.spacing,
    motion: isMotion(record.motion) ? record.motion : DEFAULT_DISPLAY_SETTINGS.motion,
  };
}

export function applyDisplaySettings(settings: DisplaySettings): void {
  const root = document.documentElement;
  root.setAttribute("data-text-size", settings.textSize);
  root.setAttribute("data-spacing", settings.spacing);
  root.setAttribute("data-motion", settings.motion);
  try {
    window.localStorage.setItem(DISPLAY_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // localStorage unavailable; settings still apply for this page load.
  }
}

export function readStoredDisplaySettings(): DisplaySettings {
  try {
    const stored = window.localStorage.getItem(DISPLAY_SETTINGS_STORAGE_KEY);
    if (!stored) return DEFAULT_DISPLAY_SETTINGS;
    return sanitize(JSON.parse(stored));
  } catch {
    return DEFAULT_DISPLAY_SETTINGS;
  }
}

/** Inlined verbatim into a <script> tag by ThemeInitScript, same caveats
 * as THEME_INIT_SOURCE: no module-scope references, runs pre-hydration. */
export const DISPLAY_SETTINGS_INIT_SOURCE = `
(function () {
  try {
    var stored = JSON.parse(window.localStorage.getItem("${DISPLAY_SETTINGS_STORAGE_KEY}") || "null");
    var textSizes = ${JSON.stringify(TEXT_SIZES)};
    var spacings = ${JSON.stringify(SPACINGS)};
    var motions = ${JSON.stringify(MOTIONS)};
    var root = document.documentElement;
    if (stored && textSizes.indexOf(stored.textSize) !== -1) {
      root.setAttribute("data-text-size", stored.textSize);
    }
    if (stored && spacings.indexOf(stored.spacing) !== -1) {
      root.setAttribute("data-spacing", stored.spacing);
    }
    if (stored && motions.indexOf(stored.motion) !== -1) {
      root.setAttribute("data-motion", stored.motion);
    }
  } catch (e) {}
})();
`;

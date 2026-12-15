export const AUDIO_SETTINGS_STORAGE_KEY = "braille-press:audio-settings";

export const VOICE_MODES = ["screen-reader", "built-in"] as const;
export type VoiceMode = (typeof VOICE_MODES)[number];

export interface AudioSettings {
  voiceMode: VoiceMode;
  voiceURI: string | null;
  rate: number;
  soundCuesEnabled: boolean;
  soundCueVolume: number;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  voiceMode: "screen-reader",
  voiceURI: null,
  rate: 1,
  soundCuesEnabled: true,
  soundCueVolume: 0.6,
};

function sanitize(value: unknown): AudioSettings {
  if (typeof value !== "object" || value === null) return DEFAULT_AUDIO_SETTINGS;
  const record = value as Record<string, unknown>;
  return {
    voiceMode: record.voiceMode === "built-in" ? "built-in" : "screen-reader",
    voiceURI: typeof record.voiceURI === "string" ? record.voiceURI : null,
    rate: typeof record.rate === "number" && record.rate > 0 ? record.rate : 1,
    soundCuesEnabled: typeof record.soundCuesEnabled === "boolean" ? record.soundCuesEnabled : true,
    soundCueVolume:
      typeof record.soundCueVolume === "number"
        ? Math.min(1, Math.max(0, record.soundCueVolume))
        : 0.6,
  };
}

export function readStoredAudioSettings(): AudioSettings {
  try {
    const stored = window.localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY);
    if (!stored) return DEFAULT_AUDIO_SETTINGS;
    return sanitize(JSON.parse(stored));
  } catch {
    return DEFAULT_AUDIO_SETTINGS;
  }
}

export function saveAudioSettings(settings: AudioSettings): void {
  try {
    window.localStorage.setItem(AUDIO_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // localStorage unavailable; settings apply for this session only.
  }
}

export const READING_SUPPORTS = [
  "wordHighlight",
  "lineFocus",
  "oneSentence",
  "tapToHear",
] as const;
export type ReadingSupport = (typeof READING_SUPPORTS)[number];

export const READING_FONTS = ["atkinson", "lexend", "openDyslexic"] as const;
export type ReadingFont = (typeof READING_FONTS)[number];

export const READING_SETTINGS_STORAGE_KEY = "braille-press:reading-settings";

export interface ReadingSettings {
  supports: Record<ReadingSupport, boolean>;
  font: ReadingFont;
}

export const DEFAULT_READING_SETTINGS: ReadingSettings = {
  supports: { wordHighlight: false, lineFocus: false, oneSentence: false, tapToHear: false },
  font: "atkinson",
};

function sanitizeReading(value: unknown): ReadingSettings {
  if (typeof value !== "object" || value === null) return DEFAULT_READING_SETTINGS;
  const record = value as Record<string, unknown>;
  const supportsRecord = (record.supports ?? {}) as Record<string, unknown>;
  const supports = { ...DEFAULT_READING_SETTINGS.supports };
  for (const key of READING_SUPPORTS) {
    if (typeof supportsRecord[key] === "boolean") supports[key] = supportsRecord[key] as boolean;
  }
  const font = (READING_FONTS as readonly string[]).includes(record.font as string)
    ? (record.font as ReadingFont)
    : "atkinson";
  return { supports, font };
}

export function readStoredReadingSettings(): ReadingSettings {
  try {
    const stored = window.localStorage.getItem(READING_SETTINGS_STORAGE_KEY);
    if (!stored) return DEFAULT_READING_SETTINGS;
    return sanitizeReading(JSON.parse(stored));
  } catch {
    return DEFAULT_READING_SETTINGS;
  }
}

export function saveReadingSettings(settings: ReadingSettings): void {
  try {
    window.localStorage.setItem(READING_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // localStorage unavailable; settings apply for this session only.
  }
}

const FONT_ATTRIBUTE: Record<ReadingFont, string | null> = {
  atkinson: null,
  lexend: "lexend",
  openDyslexic: "open-dyslexic",
};

export function applyReadingFont(font: ReadingFont): void {
  const attribute = FONT_ATTRIBUTE[font];
  if (attribute) document.documentElement.setAttribute("data-reading-font", attribute);
  else document.documentElement.removeAttribute("data-reading-font");
}

export const READING_FONT_INIT_SOURCE = `
(function () {
  try {
    var stored = JSON.parse(window.localStorage.getItem("${READING_SETTINGS_STORAGE_KEY}") || "null");
    var attrs = { lexend: "lexend", openDyslexic: "open-dyslexic" };
    if (stored && attrs[stored.font]) {
      document.documentElement.setAttribute("data-reading-font", attrs[stored.font]);
    }
  } catch (e) {}
})();
`;

"use client";

import { Localized } from "@/lib/i18n/Localized";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import { THEMES, THEME_LABELS, applyTheme, readStoredTheme, type Theme } from "@/lib/theme";
import {
  applyDisplaySettings,
  DEFAULT_DISPLAY_SETTINGS,
  readStoredDisplaySettings,
  type DisplaySettings,
  type Spacing,
  type TextSize,
} from "@/lib/displaySettings";
import {
  applyReadingFont,
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_READING_SETTINGS,
  READING_FONTS,
  READING_SUPPORTS,
  readStoredAudioSettings,
  readStoredReadingSettings,
  saveAudioSettings,
  saveReadingSettings,
  type AudioSettings,
  type ReadingFont,
  type ReadingSettings,
  type ReadingSupport,
  type VoiceMode,
} from "@/lib/audioSettings";
import { areShortcutsDisabled, setShortcutsDisabled } from "@/lib/shortcuts";
import { playEarcon } from "@/lib/earcons";
import { useI18n, useT } from "@/lib/i18n";
import type { MessageKey } from "@/lib/i18n/messages/en";
import { speak, speechSupported, hasVoiceFor } from "@/lib/speech";
import { useVoices } from "@/lib/useVoices";
import styles from "./page.module.css";

const TEXT_SIZES: TextSize[] = ["standard", "large", "x-large"];
const SPACINGS: Spacing[] = ["standard", "relaxed"];
const READING_SUPPORT_LABELS: Record<ReadingSupport, MessageKey> = {
  wordHighlight: "settings.readingSupport.wordHighlight",
  lineFocus: "settings.readingSupport.lineFocus",
  oneSentence: "settings.readingSupport.oneSentence",
  tapToHear: "settings.readingSupport.tapToHear",
};
const READING_FONT_LABELS: Record<ReadingFont, MessageKey> = {
  atkinson: "settings.font.atkinson",
  lexend: "settings.font.lexend",
  openDyslexic: "settings.font.openDyslexic",
};

/** Swatch preview colours only — the real tokens live in globals.css
 * and are what actually render once a theme is selected. */
const THEME_PREVIEW: Record<Theme, { bg: string; fg: string; accent: string }> = {
  "braille-press": { bg: "#F4EFE6", fg: "#1C1A17", accent: "#7A2513" },
  "night-press": { bg: "#14120F", fg: "#F1EADB", accent: "#E27D5F" },
  "yellow-on-black": { bg: "#000000", fg: "#FFFFFF", accent: "#FFD400" },
  "blue-daylight": { bg: "#FFFFFF", fg: "#0A1F44", accent: "#0043CE" },
  "calm-cream": { bg: "#FAF3DD", fg: "#2B2B2B", accent: "#14574A" },
};

const PREVIEW_SENTENCE =
  "C5, a resistor. Connects to supply (with C1, C11); net 1 (with C10, C3). Status: no concern.";

export function SettingsForm() {
  const t = useT();
  const { locale, text: translate } = useI18n();
  const voices = useVoices();
  const [tab, setTab] = useState("voice");
  const [theme, setTheme] = useState<Theme>("braille-press");
  const [display, setDisplay] = useState<DisplaySettings>(DEFAULT_DISPLAY_SETTINGS);
  const [audio, setAudio] = useState<AudioSettings>(DEFAULT_AUDIO_SETTINGS);
  const [reading, setReading] = useState<ReadingSettings>(DEFAULT_READING_SETTINGS);
  const [shortcutsOff, setShortcutsOff] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const [status, setStatus] = useState("Changes apply immediately, saved to this browser.");

  useEffect(() => {
    // localStorage/speechSynthesis are browser-only; sync once after mount.
    /* eslint-disable react-hooks/set-state-in-effect */
    setTheme(readStoredTheme());
    setDisplay(readStoredDisplaySettings());
    setAudio(readStoredAudioSettings());
    setReading(readStoredReadingSettings());
    setShortcutsOff(areShortcutsDisabled(window.localStorage));
    setCanSpeak(speechSupported());
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  function selectTheme(next: Theme) {
    setTheme(next);
    applyTheme(next);
    setStatus(`Theme set to ${THEME_LABELS[next]}.`);
  }

  function updateDisplay(patch: Partial<DisplaySettings>) {
    const next = { ...display, ...patch };
    setDisplay(next);
    applyDisplaySettings(next);
  }

  function updateAudio(patch: Partial<AudioSettings>) {
    const next = { ...audio, ...patch };
    setAudio(next);
    saveAudioSettings(next);
  }

  function updateReading(patch: Partial<ReadingSettings>) {
    const next = { ...reading, ...patch };
    setReading(next);
    saveReadingSettings(next);
    if (patch.font) applyReadingFont(patch.font);
  }

  function updateShortcuts(disabled: boolean) {
    setShortcutsOff(disabled);
    setShortcutsDisabled(disabled, window.localStorage);
  }

  const voiceUnavailable = audio.voiceMode === "built-in" && canSpeak && !hasVoiceFor(locale);

  const readingFontFamily =
    reading.font === "lexend"
      ? "var(--font-lexend)"
      : reading.font === "openDyslexic"
        ? '"OpenDyslexic", var(--font-body)'
        : "var(--font-body)";

  return <Localized>{(
    <div className={styles.studio}>
      <div className={styles.left}>
        <Tabs
          label="Settings sections"
          value={tab}
          onValueChange={setTab}
          items={[
            {
              value: "voice",
              label: "Voice",
              content: (
                <div className={styles.panel}>
                  <div className={styles.radioGrid} role="radiogroup" aria-label={t("settings.voiceMode")}>
                    {(["screen-reader", "built-in"] as VoiceMode[]).map((mode) => (
                      <label key={mode} className={styles.radioCard} data-checked={audio.voiceMode === mode}>
                        <input
                          type="radio"
                          name="voice-mode"
                          checked={audio.voiceMode === mode}
                          onChange={() => updateAudio({ voiceMode: mode })}
                        />
                        <span>
                          <strong>
                            {mode === "screen-reader"
                              ? t("settings.voiceMode.screenReader")
                              : t("settings.voiceMode.builtIn")}
                          </strong>
                          <span>
                            {mode === "screen-reader"
                              ? "Best if NVDA, JAWS or VoiceOver is already running."
                              : "Best if no screen reader is open and you want built-in playback."}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>

                  {audio.voiceMode === "built-in" && (
                    <>
                      {(!canSpeak || voiceUnavailable) && (
                        <p role="alert">{t("audio.unavailable")}</p>
                      )}
                      <div className={styles.row}>
                        <div className={styles.field}>
                          <label htmlFor="voice-select">{t("settings.voice")}</label>
                          <select
                            id="voice-select"
                            className={styles.select}
                            value={audio.voiceURI ?? ""}
                            onChange={(e) => updateAudio({ voiceURI: e.target.value || null })}
                          >
                            <option value="">Device default voice</option>
                            {voices.map((voice) => (
                              <option key={voice.voiceURI} value={voice.voiceURI}>
                                {voice.name} ({voice.lang})
                              </option>
                            ))}
                          </select>
                        </div>
                        <Button
                          variant="primary"
                          onClick={() => {
                            speak(translate(PREVIEW_SENTENCE), { rate: audio.rate, lang: locale === "kn" ? "kn-IN" : "en-IN" });
                            setStatus(`Playing sample at ${audio.rate.toFixed(1)}x speed.`);
                          }}
                        >
                          {t("settings.test")}
                        </Button>
                      </div>

                      <div className={styles.row}>
                        <div className={styles.sliderBox}>
                          <span className={styles.sliderHead}>
                            {t("settings.speed")}
                            <span className={styles.readout}>{audio.rate.toFixed(1)}x</span>
                          </span>
                          <input
                            type="range"
                            aria-label={t("settings.speed")}
                            min={0.5}
                            max={2}
                            step={0.1}
                            value={audio.rate}
                            onChange={(e) => updateAudio({ rate: Number(e.target.value) })}
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <div className={styles.toggleRow}>
                    <label className={styles.checkboxCard}>
                      <input
                        type="checkbox"
                        checked={audio.soundCuesEnabled}
                        onChange={(e) => updateAudio({ soundCuesEnabled: e.target.checked })}
                      />
                      {t("settings.soundCues")}
                    </label>
                    {audio.soundCuesEnabled && (
                      <div className={styles.sliderBox}>
                        <span className={styles.sliderHead}>
                          {t("settings.soundCues.volume")}
                          <span className={styles.readout}>{Math.round(audio.soundCueVolume * 100)}%</span>
                        </span>
                        <input
                          type="range"
                          aria-label={t("settings.soundCues.volume")}
                          min={0}
                          max={1}
                          step={0.05}
                          value={audio.soundCueVolume}
                          onChange={(e) => {
                            const volume = Number(e.target.value);
                            updateAudio({ soundCueVolume: volume });
                            playEarcon("step", volume);
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              ),
            },
            {
              value: "display",
              label: "Display",
              content: (
                <div className={styles.panel}>
                  <div className={styles.field}>
                    <label>{t("settings.theme")}</label>
                    <div className={styles.themeGrid} role="group" aria-label={t("settings.theme")}>
                      {THEMES.map((option) => {
                        const preview = THEME_PREVIEW[option];
                        return <Localized key={option}>{(
                          <button
                            key={option}
                            type="button"
                            className={styles.themeSwatch}
                            data-selected={theme === option}
                            style={{ background: preview.bg, color: preview.fg, borderColor: preview.accent }}
                            aria-pressed={theme === option}
                            onClick={() => selectTheme(option)}
                          >
                            {THEME_LABELS[option]}
                          </button>
                        )}</Localized>;
                      })}
                    </div>
                  </div>

                  <div className={styles.row}>
                    <div className={styles.field}>
                      <label htmlFor="text-size-select">{t("settings.textSize")}</label>
                      <select
                        id="text-size-select"
                        className={styles.select}
                        value={display.textSize}
                        onChange={(e) => updateDisplay({ textSize: e.target.value as TextSize })}
                      >
                        {TEXT_SIZES.map((size) => (
                          <option key={size} value={size}>
                            {size === "standard"
                              ? t("settings.textSize.standard")
                              : size === "large"
                                ? t("settings.textSize.large")
                                : t("settings.textSize.xLarge")}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className={styles.field}>
                      <label htmlFor="spacing-select">{t("settings.spacing")}</label>
                      <select
                        id="spacing-select"
                        className={styles.select}
                        value={display.spacing}
                        onChange={(e) => updateDisplay({ spacing: e.target.value as Spacing })}
                      >
                        {SPACINGS.map((spacing) => (
                          <option key={spacing} value={spacing}>
                            {spacing === "standard"
                              ? t("settings.spacing.standard")
                              : t("settings.spacing.relaxed")}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className={styles.toggleRow}>
                    <label className={styles.checkboxCard}>
                      <input
                        type="checkbox"
                        checked={display.motion === "reduced"}
                        onChange={(e) => updateDisplay({ motion: e.target.checked ? "reduced" : "system" })}
                      />
                      {t("settings.motion.reduced")}
                    </label>
                    <label className={styles.checkboxCard}>
                      <input
                        type="checkbox"
                        checked={shortcutsOff}
                        onChange={(e) => updateShortcuts(e.target.checked)}
                      />
                      Disable single-key shortcuts (1, 2, 3, ?)
                    </label>
                  </div>
                </div>
              ),
            },
            {
              value: "reading",
              label: "Reading support",
              content: (
                <div className={styles.panel}>
                  <div className={styles.field}>
                    <label htmlFor="reading-font-select">{t("settings.font")}</label>
                    <select
                      id="reading-font-select"
                      className={styles.select}
                      value={reading.font}
                      onChange={(e) => updateReading({ font: e.target.value as ReadingFont })}
                    >
                      {READING_FONTS.map((font) => (
                        <option key={font} value={font}>
                          {t(READING_FONT_LABELS[font])}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.toggleRow}>
                    {READING_SUPPORTS.map((support) => (
                      <label key={support} className={styles.checkboxCard}>
                        <input
                          type="checkbox"
                          checked={reading.supports[support]}
                          onChange={(e) =>
                            updateReading({ supports: { ...reading.supports, [support]: e.target.checked } })
                          }
                        />
                        {t(READING_SUPPORT_LABELS[support])}
                      </label>
                    ))}
                  </div>
                </div>
              ),
            },
            {
              value: "language",
              label: "Language",
              content: (
                <div className={styles.panel}>
                  <p>
                    The language switch in the header applies everywhere. Kannada labels are
                    in place now; lesson text is translated gradually and falls back to
                    English until it is.
                  </p>
                  <p className={styles.statusText}>
                    Voice availability depends on the device and browser. If a Kannada voice
                    is not installed, labels and lessons still switch to ಕನ್ನಡ and a screen
                    reader can read them.
                  </p>
                </div>
              ),
            },
          ]}
        />

        <div className={styles.statusBar}>
          <p role="status" aria-live="polite" className={styles.statusText}>
            {status}
          </p>
        </div>
      </div>

      <aside className={styles.preview} aria-label="Live preview">
        <div className={styles.previewHead}>
          <h2>Live sample</h2>
        </div>
        <div
          className={styles.previewBox}
          style={{
            fontFamily: readingFontFamily,
            fontSize: `calc(var(--size-body) * ${
              display.textSize === "x-large" ? 1.45 : display.textSize === "large" ? 1.2 : 1
            })`,
            lineHeight: display.spacing === "relaxed" ? 1.9 : 1.6,
            letterSpacing: display.spacing === "relaxed" ? "0.02em" : "normal",
          }}
        >
          <p>{PREVIEW_SENTENCE}</p>
          <p>This is real follow-the-wire text from the reader, shown here so you can see your settings before opening a circuit.</p>
        </div>
      </aside>
    </div>
  )}</Localized>;
}

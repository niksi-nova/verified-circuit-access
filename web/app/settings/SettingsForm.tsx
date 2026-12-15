"use client";

import { useEffect, useState } from "react";
import * as Switch from "@radix-ui/react-switch";
import { Button } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/ThemeToggle";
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
import { playEarcon } from "@/lib/earcons";
import { useT } from "@/lib/i18n";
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

export function SettingsForm() {
  const t = useT();
  const voices = useVoices();
  const [display, setDisplay] = useState<DisplaySettings>(DEFAULT_DISPLAY_SETTINGS);
  const [audio, setAudio] = useState<AudioSettings>(DEFAULT_AUDIO_SETTINGS);
  const [reading, setReading] = useState<ReadingSettings>(DEFAULT_READING_SETTINGS);
  const [canSpeak, setCanSpeak] = useState(false);

  useEffect(() => {
    // localStorage/speechSynthesis are browser-only; sync once after mount.
    /* eslint-disable react-hooks/set-state-in-effect */
    setDisplay(readStoredDisplaySettings());
    setAudio(readStoredAudioSettings());
    setReading(readStoredReadingSettings());
    setCanSpeak(speechSupported());
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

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

  const voiceUnavailable = audio.voiceMode === "built-in" && canSpeak && !hasVoiceFor("en");

  return (
    <div>
      <section className={styles.section} aria-labelledby="settings-theme">
        <h2 id="settings-theme">{t("settings.theme")}</h2>
        <ThemeToggle />
      </section>

      <section className={styles.section} aria-labelledby="settings-text">
        <h2 id="settings-text">{t("settings.textSize")}</h2>
        <div className={styles.optionGroup} role="group" aria-label={t("settings.textSize")}>
          {TEXT_SIZES.map((size) => (
            <button
              key={size}
              type="button"
              className={styles.option}
              aria-pressed={display.textSize === size}
              onClick={() => updateDisplay({ textSize: size })}
            >
              {size === "standard"
                ? t("settings.textSize.standard")
                : size === "large"
                  ? t("settings.textSize.large")
                  : t("settings.textSize.xLarge")}
            </button>
          ))}
        </div>

        <h2>{t("settings.spacing")}</h2>
        <div className={styles.optionGroup} role="group" aria-label={t("settings.spacing")}>
          {SPACINGS.map((spacing) => (
            <button
              key={spacing}
              type="button"
              className={styles.option}
              aria-pressed={display.spacing === spacing}
              onClick={() => updateDisplay({ spacing })}
            >
              {spacing === "standard" ? t("settings.spacing.standard") : t("settings.spacing.relaxed")}
            </button>
          ))}
        </div>

        <h2>{t("settings.motion")}</h2>
        <div className={styles.row}>
          <label htmlFor="motion-switch">{t("settings.motion.reduced")}</label>
          <Switch.Root
            id="motion-switch"
            className={styles.switchRoot}
            checked={display.motion === "reduced"}
            onCheckedChange={(checked) => updateDisplay({ motion: checked ? "reduced" : "system" })}
          >
            <Switch.Thumb className={styles.switchThumb} />
          </Switch.Root>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="settings-reading">
        <h2 id="settings-reading">{t("settings.readingSupport")}</h2>
        {READING_SUPPORTS.map((support) => (
          <div className={styles.checkboxRow} key={support}>
            <input
              id={`support-${support}`}
              type="checkbox"
              checked={reading.supports[support]}
              onChange={(e) =>
                updateReading({ supports: { ...reading.supports, [support]: e.target.checked } })
              }
            />
            <label htmlFor={`support-${support}`}>{t(READING_SUPPORT_LABELS[support])}</label>
          </div>
        ))}

        <h2>{t("settings.font")}</h2>
        <div className={styles.optionGroup} role="radiogroup" aria-label={t("settings.font")}>
          {READING_FONTS.map((font) => (
            <button
              key={font}
              type="button"
              role="radio"
              aria-checked={reading.font === font}
              className={styles.option}
              onClick={() => updateReading({ font })}
            >
              {t(READING_FONT_LABELS[font])}
            </button>
          ))}
        </div>
        <p
          className={styles.fontSample}
          style={{
            fontFamily:
              reading.font === "lexend"
                ? "var(--font-lexend)"
                : reading.font === "openDyslexic"
                  ? '"OpenDyslexic", var(--font-body)'
                  : "var(--font-body)",
          }}
        >
          The quick brown fox jumps over the lazy dog.
        </p>
      </section>

      <section className={styles.section} aria-labelledby="settings-voice">
        <h2 id="settings-voice">{t("settings.voiceMode")}</h2>
        <div className={styles.optionGroup} role="radiogroup" aria-label={t("settings.voiceMode")}>
          {(["screen-reader", "built-in"] as VoiceMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={audio.voiceMode === mode}
              className={styles.option}
              onClick={() => updateAudio({ voiceMode: mode })}
            >
              {mode === "screen-reader"
                ? t("settings.voiceMode.screenReader")
                : t("settings.voiceMode.builtIn")}
            </button>
          ))}
        </div>

        {audio.voiceMode === "built-in" && (
          <>
            {!canSpeak ? (
              <p className={styles.voiceUnavailable}>{t("audio.unavailable")}</p>
            ) : voiceUnavailable ? (
              <p className={styles.voiceUnavailable}>{t("audio.unavailable")}</p>
            ) : null}

            <div className={styles.row}>
              <label htmlFor="voice-select">{t("settings.voice")}</label>
              <select
                id="voice-select"
                className={styles.select}
                value={audio.voiceURI ?? ""}
                onChange={(e) => updateAudio({ voiceURI: e.target.value || null })}
              >
                <option value="">{t("settings.voice")} (default)</option>
                {voices.map((voice) => (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {voice.name} ({voice.lang})
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.row}>
              <label htmlFor="rate-slider">{t("settings.speed")}</label>
              <input
                id="rate-slider"
                className={styles.slider}
                type="range"
                min={0.5}
                max={2}
                step={0.1}
                value={audio.rate}
                onChange={(e) => updateAudio({ rate: Number(e.target.value) })}
              />
              <span>{audio.rate.toFixed(1)}x</span>
            </div>

            <Button
              variant="secondary"
              onClick={() =>
                speak("This is how the built-in voice sounds at the current speed.", {
                  rate: audio.rate,
                })
              }
            >
              {t("settings.test")}
            </Button>
          </>
        )}
      </section>

      <section className={styles.section} aria-labelledby="settings-sound">
        <h2 id="settings-sound">{t("settings.soundCues")}</h2>
        <div className={styles.row}>
          <Switch.Root
            id="sound-cues-switch"
            className={styles.switchRoot}
            checked={audio.soundCuesEnabled}
            onCheckedChange={(checked) => updateAudio({ soundCuesEnabled: checked })}
          >
            <Switch.Thumb className={styles.switchThumb} />
          </Switch.Root>
          <label htmlFor="sound-cues-switch">{t("settings.soundCues")}</label>
        </div>
        {audio.soundCuesEnabled && (
          <div className={styles.row}>
            <label htmlFor="volume-slider">{t("settings.soundCues.volume")}</label>
            <input
              id="volume-slider"
              className={styles.slider}
              type="range"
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
      </section>
    </div>
  );
}

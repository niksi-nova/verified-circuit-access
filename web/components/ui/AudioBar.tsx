import { Button } from "@/components/ui/Button";
import { FasterIcon, PauseIcon, PlayIcon, RepeatIcon, SlowerIcon } from "@/components/ui/icons";
import styles from "./AudioBar.module.css";

/** Bottom audio control bar for built-in voice mode. Presentational: the
 * caller supplies state and handlers so it can sit on top of either the
 * Web Speech API (lib/speech.ts) or a screen-reader-only layout where
 * these controls are hidden entirely. */
export function AudioBar({
  className,
  playing,
  caption,
  onPlayPause,
  onRepeat,
  onSlower,
  onFaster,
}: {
  className?: string;
  playing: boolean;
  caption: string;
  onPlayPause: () => void;
  onRepeat: () => void;
  onSlower: () => void;
  onFaster: () => void;
}) {
  return (
    <div className={`${styles.bar} ${className ?? ""}`} role="group" aria-label="Audio controls">
      <p className={styles.caption} aria-live="polite">
        {caption}
      </p>
      <div className={styles.controls}>
        <Button variant="icon" onClick={onSlower} aria-label="Slower">
          <SlowerIcon />
        </Button>
        <Button variant="primary" onClick={onPlayPause} aria-label={playing ? "Pause" : "Resume"}>
          {playing ? <PauseIcon /> : <PlayIcon />}
          {playing ? "Pause" : "Resume"}
        </Button>
        <Button variant="icon" onClick={onRepeat} aria-label="Repeat">
          <RepeatIcon />
        </Button>
        <Button variant="icon" onClick={onFaster} aria-label="Faster">
          <FasterIcon />
        </Button>
      </div>
    </div>
  );
}

export type LessonCommand = "play" | "pause" | "slower" | "faster" | "next" | "previous" | "repeat" | "stop-listening";
const ALIASES: Record<LessonCommand, string[]> = {
  play: ["play", "continue", "resume", "start", "continue reading", "play lesson", "ಮುಂದುವರಿಸಿ", "ಮುಂದುವರೆಸಿ", "ಮುಂದುವರೆಯಿರಿ", "ಓದಿ", "ಪ್ರಾರಂಭಿಸಿ", "ಆರಂಭಿಸಿ", "ಪ್ಲೇ"],
  pause: ["pause", "stop", "pause reading", "ವಿರಾಮ", "ವಿರಾಮ ನೀಡಿ", "ನಿಲ್ಲಿಸಿ", "ಓದುವುದನ್ನು ನಿಲ್ಲಿಸಿ", "ಪಾಸ್"],
  slower: ["slow", "slowly", "slower", "slow down", "read slowly", "ನಿಧಾನ", "ನಿಧಾನವಾಗಿ", "ನಿಧಾನವಾಗಿ ಓದಿ", "ವೇಗ ಕಡಿಮೆ ಮಾಡಿ", "ಸ್ಲೋ"],
  faster: ["faster", "fast", "speed up", "read faster", "ವೇಗವಾಗಿ", "ಬೇಗ", "ವೇಗ ಹೆಚ್ಚಿಸಿ", "ಫಾಸ್ಟರ್"],
  next: ["next", "next part", "ಮುಂದಿನದು", "ಮುಂದಿನ ಭಾಗ"],
  previous: ["previous", "previous part", "back", "ಹಿಂದಿನದು", "ಹಿಂದಿನ ಭಾಗ"],
  repeat: ["repeat", "repeat sentence", "again", "ಮತ್ತೆ ಓದಿ", "ಮತ್ತೊಮ್ಮೆ", "ಪುನರಾವರ್ತಿಸಿ"],
  "stop-listening": ["stop listening", "microphone off", "ಕೇಳುವುದನ್ನು ನಿಲ್ಲಿಸಿ", "ಮೈಕ್ರೋಫೋನ್ ನಿಲ್ಲಿಸಿ"],
};

/** Match complete commands only, so a sentence mentioning "pause" cannot act as a command. */
export function parseLessonCommand(transcript: string): LessonCommand | null {
  const normalized = transcript.normalize("NFC").toLowerCase().replace(/[.,!?।]/g, "").replace(/^please\s+/, "").replace(/\s+/g, " ").trim();
  for (const [command, aliases] of Object.entries(ALIASES)) {
    if (aliases.includes(normalized)) return command as LessonCommand;
  }
  return null;
}

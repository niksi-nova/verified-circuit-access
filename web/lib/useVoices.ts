import { useEffect, useState } from "react";
import { speechSupported } from "@/lib/speech";

/** Speech Synthesis voices load asynchronously in some browsers (notably
 * Chrome) — the list is empty until the voiceschanged event fires. */
export function useVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (!speechSupported()) return undefined;
    function update() {
      setVoices(window.speechSynthesis.getVoices());
    }
    update();
    window.speechSynthesis.addEventListener("voiceschanged", update);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", update);
  }, []);

  return voices;
}

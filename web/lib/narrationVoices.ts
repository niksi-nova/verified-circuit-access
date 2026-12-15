/** Choose an installed voice rather than relying on the browser's regional default. */
export function voiceId(voice: SpeechSynthesisVoice): string {
  return voice.voiceURI || voice.name;
}

export function voicesForLanguage(voices: SpeechSynthesisVoice[], lang: string) {
  const prefix = lang.toLowerCase().split(/[-_]/)[0];
  return voices.filter((voice) => voice.lang.toLowerCase().split(/[-_]/)[0] === prefix);
}

export function chooseNarrationVoice(
  voices: SpeechSynthesisVoice[], lang: string, preferredId = "",
): SpeechSynthesisVoice | undefined {
  const matching = voicesForLanguage(voices, lang);
  const preferred = matching.find((voice) => voiceId(voice) === preferredId);
  if (preferred) return preferred;
  const english = lang.toLowerCase().startsWith("en");
  function score(voice: SpeechSynthesisVoice) {
    let rank = voice.lang.toLowerCase() === lang.toLowerCase() ? 10 : 0;
    if (/enhanced|premium|natural|neural/i.test(voice.name)) rank += 50;
    if (english) {
      if (/\bsamantha\b/i.test(voice.name)) rank += 200;
      else if (/google us english/i.test(voice.name)) rank += 180;
      else if (/\bava\b|\bzoe\b|\ballison\b|\bkaren\b/i.test(voice.name)) rank += 120;
    }
    return rank;
  }
  return matching.map((voice, index) => ({ voice, index, rank: score(voice) }))
    .sort((a, b) => b.rank - a.rank || a.index - b.index)[0]?.voice;
}

export function voiceStorageKey(lang: string) {
  return `braille-press:narration-voice:${lang.split(/[-_]/)[0].toLowerCase()}`;
}

export function readVoicePreference(lang: string) {
  try { return window.localStorage.getItem(voiceStorageKey(lang)) ?? ""; }
  catch { return ""; }
}

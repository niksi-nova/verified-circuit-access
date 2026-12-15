/** Small in-memory cache shared by playback and next-line prefetching. */
const pending = new Map<string, Promise<Blob>>();

export function nativeNarration(text: string, voice: string): Promise<Blob> {
  const key = JSON.stringify([voice, text]);
  const cached = pending.get(key);
  if (cached) return cached;
  const request = fetch("/api/narration", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice }), signal: AbortSignal.timeout(25000),
  }).then(async (response) => {
    if (!response.ok || !response.headers.get("content-type")?.startsWith("audio/wav")) {
      throw new Error("Voice audio is unavailable");
    }
    const blob = await response.blob();
    if (blob.size <= 44) throw new Error("Voice audio is empty");
    return blob;
  }).catch((error) => { pending.delete(key); throw error; });
  pending.set(key, request);
  if (pending.size > 12) pending.delete(pending.keys().next().value!);
  return request;
}

/** A visually-hidden live region for status announcements (e.g. "now
 * speaking: resistor R1", "saved", "could not reach the engine").
 * `politeness` defaults to "polite" so announcements never interrupt. */
export function LiveRegion({
  message,
  politeness = "polite",
}: {
  message: string;
  politeness?: "polite" | "assertive";
}) {
  return (
    <div aria-live={politeness} aria-atomic="true" className="visually-hidden">
      {message}
    </div>
  );
}

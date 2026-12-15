import type { MessageKey } from "./en";

/** Kannada strings intentionally left empty — no machine translation.
 * useT() falls back to the English string for any key missing here. */
const kn: Partial<Record<MessageKey, string>> = {};

export default kn;

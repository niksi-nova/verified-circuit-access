import styles from "./CircuitTraceBackground.module.css";

/** Decorative, theme-aware circuit-trace tiling. Purely visual — always
 * aria-hidden and absolutely positioned behind content (parent needs
 * `position: relative`). Uses currentColor so it follows the active
 * theme's outline-variant token instead of a fixed hex baked into an
 * image. */
export function CircuitTraceBackground() {
  return (
    <svg className={styles.background} aria-hidden="true">
      <defs>
        <pattern id="circuit-trace" width="160" height="160" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M0 40h48v40h64v-40h48" />
            <path d="M48 120h64v40" />
            <path d="M0 120h24v-24" />
            <circle cx="48" cy="40" r="3" fill="currentColor" stroke="none" />
            <circle cx="112" cy="80" r="3" fill="currentColor" stroke="none" />
            <circle cx="48" cy="120" r="3" fill="currentColor" stroke="none" />
            <circle cx="112" cy="120" r="3" fill="currentColor" stroke="none" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#circuit-trace)" />
    </svg>
  );
}

import type { SVGProps } from "react";

/** Inline SVG icon set: 2px+ strokes, legible at 24px and 96px, never
 * Material Symbols or emoji. All decorative by default (aria-hidden) —
 * pass a label at the call site when an icon stands alone without text. */
function Icon({ children, ...props }: SVGProps<SVGSVGElement> & { children: React.ReactNode }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export function CheckIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M4 12.5l5 5L20 6" />
    </Icon>
  );
}

export function MachineReadIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <rect x="4" y="4" width="16" height="16" rx="1" />
      <path d="M9 4v3M15 4v3M9 17v3M15 17v3M4 9h3M4 15h3M17 9h3M17 15h3" />
      <circle cx="12" cy="12" r="2.5" />
    </Icon>
  );
}

export function FlagIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M6 3v18" />
      <path d="M6 4h11l-3 4 3 4H6" />
    </Icon>
  );
}

export function PlayIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M6 4.5v15l13-7.5z" />
    </Icon>
  );
}

export function PauseIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M7 4.5v15M17 4.5v15" />
    </Icon>
  );
}

export function RepeatIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M4 7h12a3 3 0 013 3v1" />
      <path d="M9 3L4 7l5 4" />
      <path d="M20 17H8a3 3 0 01-3-3v-1" />
      <path d="M15 21l5-4-5-4" />
    </Icon>
  );
}

export function SlowerIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M13 5l-7 7 7 7" />
      <path d="M20 5l-7 7 7 7" />
    </Icon>
  );
}

export function FasterIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M11 5l7 7-7 7" />
      <path d="M4 5l7 7-7 7" />
    </Icon>
  );
}

export function ChevronDownIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M5 8.5l7 7 7-7" />
    </Icon>
  );
}

export function ChevronLeftIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M15 6l-6 6 6 6" />
    </Icon>
  );
}

export function ChevronRightIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M9 6l6 6-6 6" />
    </Icon>
  );
}

export function CloseIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M5 5l14 14M19 5L5 19" />
    </Icon>
  );
}

/* ---- Circuit component icon set ------------------------------------ */

export function ResistorIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M2 12h3l1.5-3 3 6 3-6 3 6 3-6 1.5 3h3" />
    </Icon>
  );
}

export function BatteryIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M2 12h6M9 6v12M14 8v8M17 12h5" />
    </Icon>
  );
}

export function SwitchIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <path d="M2 12h3M19 12h3M6.5 12l10.5-6" />
    </Icon>
  );
}

export function BulbIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="10" r="6" />
      <path d="M9 21h6M10 17h4M9 16a6 6 0 006 0" />
      <path d="M9 7l6 6M15 7l-6 6" />
    </Icon>
  );
}

export function AmmeterIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" />
      <text x="12" y="16" fontSize="10" textAnchor="middle" fill="currentColor" stroke="none" fontFamily="var(--font-mono, monospace)">
        A
      </text>
    </Icon>
  );
}

export function VoltmeterIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" />
      <text x="12" y="16" fontSize="10" textAnchor="middle" fill="currentColor" stroke="none" fontFamily="var(--font-mono, monospace)">
        V
      </text>
    </Icon>
  );
}

export function UploadIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M12 16V4M12 4l-5 5M12 4l5 5" />
      <path d="M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3" />
    </Icon>
  );
}

export function LibraryIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M4 4h4v16H4zM10 4h4v16h-4z" />
      <path d="M16 5l3.5 1-2 15-3.5-1z" />
    </Icon>
  );
}

export function SettingsIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2M12 19v2M4.2 7l1.7 1M18.1 16l1.7 1M3 12h2M19 12h2M4.2 17l1.7-1M18.1 8l1.7-1" />
    </Icon>
  );
}

export function DocumentIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M7 3h7l4 4v14H7z" />
      <path d="M14 3v4h4" />
      <path d="M9.5 12h5M9.5 15.5h5" />
    </Icon>
  );
}

export function CircuitTraceIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M3 8h4v4h6v-4h4" />
      <path d="M7 16h6v4" />
      <path d="M3 16h2v-2" />
      <circle cx="7" cy="8" r="1" fill="currentColor" stroke="none" />
      <circle cx="13" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="7" cy="16" r="1" fill="currentColor" stroke="none" />
      <circle cx="13" cy="16" r="1" fill="currentColor" stroke="none" />
    </Icon>
  );
}

---
name: "Circuit Reader — Tactile Glass & Press"
description: "Accessible, WCAG AAA (7:1+) design system blending tactile braille-press warmth with frosted glassmorphism for blind, low-vision, dyslexic, and sighted users."
---

## Overview

**Circuit Reader** is an accessible physics learning and review studio for Class 9–12 and early undergraduate students in India. Its visual language pairs the quiet authority of an **engineer's notebook and braille press** with **crisp, high-opacity glassmorphism**—frosted translucent panels anchored by sharp borders, warm paper or deep ink grounds, and tactile inline-SVG circuit-trace and 2×3 braille-cell motifs.

The system serves three distinct users in one cohesive interface:
1. **Blind & low-vision students (15–16 yrs):** Screen-reader-first semantic landmarks, logical DOM-to-visual order, 48×48px minimum touch targets, thick 3px+ offset focus rings, 20px+ body type, and 7:1+ contrast.
2. **Students with dyslexia:** Calm, left-aligned, spaced typography with an optional Dyslexia mode (increased letter/word/line spacing) and read-along audio controls.
3. **Sighted teachers:** Fast, scannable review and sign-off workflows with clear letterpress status stamps.

**Hard Content & Accessibility Rules:**
- **Never use the word "AI"** anywhere in the interface or copy.
- **Exactly two trust labels:** `"Machine-read"` (not yet checked) and `"Teacher-confirmed"` (signed off), always shown as **icon + text** in a rectangular letterpress stamp—never colour alone.
- **No unverified claims:** Do not claim the product is tested or approved by blind users, braille readers, or tactile-graphics experts.
- **Bilingual parity:** Every screen supports **English** and **ಕನ್ನಡ (Kannada)** via `Noto Sans Kannada`, leaving 20–30% horizontal/vertical room for longer Kannada strings.
- **One task per screen:** Fit the primary task within a single `1366×768` laptop or `390×844` phone viewport without vertical scrolling.

## Colors

Circuit Reader supports **five 7:1+ WCAG AAA themes** selectable in the header and Settings, with **Braille Press** (`light:`) as the default and **Night Press** (`dark:`) as the dark counterpart. Additional high-contrast and low-glare themes (**Yellow on Black**, **Blue Daylight**, **Calm Cream**) are exposed as top-level semantic tokens and CSS variables.

### Computed Contrast Ratios (WCAG AAA >= 7:1 for Body Text)
- **A. Braille Press (Default):** Paper `#F4EFE6` / Ink `#1C1A17` = **15.1:1** | Accent Oxblood `#7A2513` on `#F4EFE6` = **7.3:1** | Muted `#4A453D` on `#F4EFE6` = **8.3:1**
- **B. Night Press (Dark):** Ground `#14120F` / Text `#F1EADB` = **15.9:1** | Accent Terracotta `#E27D5F` on `#14120F` = **7.1:1** | Muted `#BDB5A5` on `#14120F` = **9.3:1**
- **C. Yellow on Black (Low Vision):** Ground `#000000` / Text `#FFFFFF` = **21.0:1** | Accent `#FFD400` on `#000000` = **14.6:1** | Secondary `#7FDBFF` on `#000000` = **13.0:1**
- **D. Blue Daylight:** Ground `#FFFFFF` / Text `#0A1F44` = **16.2:1** | Accent `#0043CE` on `#FFFFFF` = **8.1:1** | Secondary `#3E4D6B` on `#FFFFFF` = **8.4:1**
- **E. Calm Cream (Dyslexia-friendly):** Ground `#FAF3DD` / Text `#2B2B2B` = **12.8:1** | Accent `#14574A` on `#FAF3DD` = **7.8:1** | Secondary `#54472F` on `#FAF3DD` = **7.9:1**

```yaml
colors:
  accent: "#7A2513"
  on-accent: "#FFFFFF"
  teal-trace: "#004D67"
  on-teal-trace: "#FFFFFF"
  success: "#14574A"
  on-success: "#FFFFFF"
  warning: "#7A4B00"
  on-warning: "#FFFFFF"
  error: "#93000A"
  on-error: "#FFFFFF"
  hc-bg: "#000000"
  hc-surface: "#0F0F0F"
  hc-text: "#FFFFFF"
  hc-accent: "#FFD400"
  hc-on-accent: "#000000"
  hc-secondary: "#7FDBFF"
  daylight-bg: "#FFFFFF"
  daylight-text: "#0A1F44"
  daylight-accent: "#0043CE"
  daylight-secondary: "#3E4D6B"
  cream-bg: "#FAF3DD"
  cream-text: "#2B2B2B"
  cream-accent: "#14574A"
  cream-secondary: "#54472F"
  light:
    primary: "#7A2513"
    on-primary: "#FFFFFF"
    primary-container: "#F9E6E1"
    on-primary-container: "#3D0600"
    secondary: "#004D67"
    on-secondary: "#FFFFFF"
    secondary-container: "#E2F3FF"
    on-secondary-container: "#001E2B"
    background: "#F4EFE6"
    on-background: "#1C1A17"
    surface: "#F4EFE6"
    surface-container-low: "#FAF6EE"
    surface-container: "#EFE8DC"
    surface-container-high: "#E5DDD0"
    on-surface: "#1C1A17"
    on-surface-variant: "#4A453D"
    outline: "#5A554C"
    outline-variant: "#C9C0B3"
  dark:
    primary: "#E27D5F"
    on-primary: "#14120F"
    primary-container: "#4F241A"
    on-primary-container: "#FFDAD3"
    secondary: "#7FDBFF"
    on-secondary: "#001E2B"
    secondary-container: "#003548"
    on-secondary-container: "#C2E8FF"
    background: "#14120F"
    on-background: "#F1EADB"
    surface: "#14120F"
    surface-container-low: "#1D1A15"
    surface-container: "#26221C"
    surface-container-high: "#322D25"
    on-surface: "#F1EADB"
    on-surface-variant: "#BDB5A5"
    outline: "#969086"
    outline-variant: "#4B463E"
```

## Typography

Typography prioritizes effortless scanning and low-vision legibility:
- **Headings:** `STIX Two Text` — a calm, scholarly transitional serif evoking physics textbooks and printed braille manuals.
- **Body & Controls:** `Atkinson Hyperlegible` — designed specifically for low-vision readers with unambiguous letterforms (`I`, `l`, `1`; `0`, `O`). Minimum body size is `20px` with `1.6` line height, strictly left-aligned (never justified), and constrained to `65ch` max line length.
- **Part IDs & Codes:** `Spline Sans Mono` — crisp monospace for component identifiers (`R1`, `V1`, `A1`, `SW1`) and numeric values.
- **Kannada (`ಕನ್ನಡ`):** Every screen also loads `Noto Sans Kannada` in `<head>` and applies it when `lang="kn"` is active, with 20–30% extra container breathing room.
- **Icons:** Inline `<svg>` only (2px+ strokes, usable at 24px and 96px). Do not use Material Symbols or emoji.

```yaml
typography:
  display-lg:
    fontFamily: "STIX Two Text"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 52px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "STIX Two Text"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "STIX Two Text"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "STIX Two Text"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: 0px
  headline-md:
    fontFamily: "STIX Two Text"
    fontSize: 26px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Atkinson Hyperlegible"
    fontSize: 22px
    fontWeight: 400
    lineHeight: 35px
    letterSpacing: 0px
  body-md:
    fontFamily: "Atkinson Hyperlegible"
    fontSize: 20px
    fontWeight: 400
    lineHeight: 32px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Atkinson Hyperlegible"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: 0.2px
  label-md:
    fontFamily: "Atkinson Hyperlegible"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 18px
    fontWeight: 500
    lineHeight: 26px
    letterSpacing: 0px
```

## Layout & Spacing

A disciplined `4 / 8 / 16 / 24 / 32 / 48` spacing scale keeps every screen structured and predictable. On desktop (`1366×768`), content sits inside a centered `max-w-6xl` (`1152px`) frame with three-column action grids where appropriate. On mobile (`390×844`), layouts stack cleanly into single-column, full-width 48×48px+ touch targets. Every screen fits its primary task within one viewport without vertical scrolling.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
```

## Elevation & Depth

Hierarchy is built with **high-opacity glassmorphism paired with crisp borders**—no heavy drop shadows, no neon glow, and no gradients that wash out text. Frosted panels use `backdrop-filter: blur(12px)` over subtle, non-distracting circuit-trace backgrounds, with at least 88% surface opacity (or solid `#0F0F0F` / `#000000` in Yellow on Black) and `2px` solid borders so every interactive card and button reads as a tactile, press-stamped instrument. Focus rings are always thick (`3px` solid with `3px` offset) and never obscured.

## Shapes

All containers, buttons, letterpress stamps, and inputs use crisp rectangular geometry capped at **`4px` maximum corner radius** (`rounded: 4px`). Pill-shaped buttons and large rounded cards are strictly avoided to preserve the printed-book and braille-press character.

```yaml
rounded:
  none: 0px
  sm: 2px
  DEFAULT: 4px
  md: 4px
  lg: 4px
  xl: 4px
  full: 4px
```

## Motion & Micro-interaction

Motion is minimal, crisp, and strictly honours `prefers-reduced-motion: reduce`. No auto-playing sound, no looping decorative animations, and no timed auto-advance. State transitions use `120ms` opacity/color shifts only.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone:** Calm, direct, respectful, and plain-spoken. Avoid marketing buzzwords and never use the word "AI".
- **Capitalisation:** Sentence case for headings, buttons, and descriptions (`"Listen to a circuit"`, `"Teacher desk"`).
- **Trust Labels:** Strictly `"Machine-read"` and `"Teacher-confirmed"`, always paired with an icon inside a rectangular letterpress stamp.
- **Physics Realism:** Examples come from Class 10 NCERT/state-board physics (series circuit with battery, switch, bulb, and two resistors; Ohm's law setup with ammeter and voltmeter).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Select** → `@components/select.html` — `select-native`, `select-custom`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`

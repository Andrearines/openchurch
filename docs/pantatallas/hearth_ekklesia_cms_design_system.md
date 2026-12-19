---
name: "Hearth — Ekklesia CMS"
description: "Warm editorial design system with Fraunces serif headings, DM Sans UI typography, cream paper surfaces, and deep slate-blue primary accents for Ekklesia CMS."
---

## Overview

Hearth is a warm editorial design system crafted for **Ekklesia CMS**, a desktop church management platform for publishing sermons, blogs, events, donations, and construction projects. It evokes the calm, trustworthy warmth of editorial publications like *Kinfolk*, *Substack*, and *NYT Cooking*—replacing cold corporate dashboards with cream paper surfaces, crisp hairline borders, serif display headings, and an unhurried reading rhythm.

## Colors

The palette pairs warm cream paper grounds (`#FAF4EB` and `#FFFDF9`) with deep slate-navy (`#2E4A70`) for primary actions and active navigation, warm amber-gold (`#DEAD55`) for secondary highlights, and terracotta (`#A46D53`) for editorial tags and chart series.

- **Primary (`#2E4A70`):** Active sidebar item, primary CTA buttons, links, and key metrics.
- **Secondary (`#DEAD55`):** Secondary accents, highlight badges, and chart series.
- **Tertiary (`#A46D53`):** Editorial category tags, chart series, and warm accents.
- **Background & Surfaces:** `#FAF4EB` page canvas, `#FFFDF9` elevated cards and panels, `#F2ECE1` inset fields and table headers.
- **Ink & Borders:** `#1D242E` primary ink, `#67635C` secondary ink, `#DFD9D0` 1px hairline borders.
- **Semantic Status:** `#217B44` success, `#AB6C00` warning/pending, `#BE423F` danger/destructive.

```yaml
colors:
  primary: "#2E4A70"
  on-primary: "#FFFCF6"
  primary-soft: "#DFEBFB"
  on-primary-soft: "#1D242E"
  secondary: "#DEAD55"
  on-secondary: "#1D242E"
  tertiary: "#A46D53"
  on-tertiary: "#0B0E12"
  background: "#FAF4EB"
  on-background: "#1D242E"
  surface: "#FFFDF9"
  on-surface: "#1D242E"
  surface-2: "#F2ECE1"
  on-surface-2: "#1D242E"
  ink: "#1D242E"
  ink-2: "#67635C"
  line: "#DFD9D0"
  inverse: "#203A5D"
  on-inverse: "#FFFCF6"
  success: "#217B44"
  on-success: "#FFFCF6"
  warning: "#AB6C00"
  on-warning: "#0E0D0D"
  danger: "#BE423F"
  on-danger: "#FFFCF6"
```

## Typography

Hearth pairs **Fraunces** (a soft, expressive editorial serif) for page titles, section headings, and featured figures with **DM Sans** for clean, legible UI controls, tables, and body copy. All numerical metrics, currencies, and timestamps use `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Fraunces"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Fraunces"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Fraunces"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Fraunces"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "DM Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "DM Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "DM Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "DM Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "DM Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "DM Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "DM Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "DM Sans"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.4px
```

## Layout & Spacing

Desktop-first application shell with a fixed-width `240px` left sidebar (`bg-surface` with `border-r border-line`) and a fluid main content area on `bg-background` (`max-w-[1200px]` inner container). Spacing follows a strict `4px` / `8px` grid rhythm.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 32px
```

## Elevation & Depth

Hearth uses **low-contrast hairline borders** (`1px solid #DFD9D0`) and **tonal surface layering** (`#FAF4EB` ground → `#FFFDF9` card → `#F2ECE1` inset well) rather than heavy drop shadows. Interactive cards use subtle `transition-colors` and border darkening on hover; modals or featured dark cards (`bg-inverse`) rely on tonal contrast.

## Shapes

Soft, approachable corners that balance editorial precision with warmth: `8px` for buttons and inputs, `12px` for cards and panels, and `9999px` for status pills and avatars.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Motion is understated and purposeful. Interactive state transitions (button hovers, sidebar active states, chip toggles) settle in `150ms` with `ease-out`. Nothing loops or bounces.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Language:** Warm, respectful Spanish tailored to church leadership and community administration.
- **Capitalisation:** Title Case for screen titles and primary navigation items; Sentence case for descriptions, table cells, and form helpers.
- **Numbers & Dates:** Currency formatted as `$12,450` or `$250.00` (USD) with `tabular-nums`; dates as `10 Dic 2026` or `14/12/2026` in form inputs.
- **Do's and Don'ts:**
  - Do use `#FFFDF9` cards with `1px solid #DFD9D0` borders on `#FAF4EB` canvas.
  - Do use `Fraunces` for page titles, card headings, and hero metric values.
  - Do NOT use heavy drop shadows, neon gradients, or `backdrop-blur`.
  - Do NOT invent arbitrary colors or generic Tailwind grays outside the Hearth token set.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`

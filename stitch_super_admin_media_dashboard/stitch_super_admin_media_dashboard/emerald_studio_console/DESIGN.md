---
name: Emerald Studio Console
colors:
  surface: '#f8f9ff'
  surface-dim: '#cbdbf5'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e5eeff'
  surface-container-high: '#dce9ff'
  surface-container-highest: '#d3e4fe'
  on-surface: '#0b1c30'
  on-surface-variant: '#3e4a3d'
  inverse-surface: '#213145'
  inverse-on-surface: '#eaf1ff'
  outline: '#6e7b6c'
  outline-variant: '#bdcaba'
  surface-tint: '#006e2d'
  primary: '#006b2c'
  on-primary: '#ffffff'
  primary-container: '#00873a'
  on-primary-container: '#f7fff2'
  inverse-primary: '#62df7d'
  secondary: '#565e74'
  on-secondary: '#ffffff'
  secondary-container: '#dae2fd'
  on-secondary-container: '#5c647a'
  tertiary: '#bb0112'
  on-tertiary: '#ffffff'
  tertiary-container: '#e02928'
  on-tertiary-container: '#fffbff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#7ffc97'
  primary-fixed-dim: '#62df7d'
  on-primary-fixed: '#002109'
  on-primary-fixed-variant: '#005320'
  secondary-fixed: '#dae2fd'
  secondary-fixed-dim: '#bec6e0'
  on-secondary-fixed: '#131b2e'
  on-secondary-fixed-variant: '#3f465c'
  tertiary-fixed: '#ffdad6'
  tertiary-fixed-dim: '#ffb4ab'
  on-tertiary-fixed: '#410002'
  on-tertiary-fixed-variant: '#93000b'
  background: '#f8f9ff'
  on-background: '#0b1c30'
  surface-variant: '#d3e4fe'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 40px
    fontWeight: '800'
    lineHeight: 48px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 30px
    fontWeight: '800'
    lineHeight: 38px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.015em
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  stat-metric:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '800'
    lineHeight: 36px
    letterSpacing: -0.02em
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  label-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 11px
    fontWeight: '700'
    lineHeight: 14px
    letterSpacing: 0.03em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-mobile: 0.75rem
  margin: 2rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

The design system establishes a high-clarity, modern, and operationally rigorous dashboard identity engineered specifically for multi-channel creators, talent managers, and media operators managing YouTube and Instagram estates. The interface eliminates cognitive friction for non-technical users by transforming high-volume operational metrics into scannable, confident cards and actionable workflows. 

Rooted in a **clean, modern high-contrast aesthetic**, the visual approach balances executive clarity with direct utility. Generous whitespace, pristine structural contrast, and focused semantic signaling keep users oriented across sprawling digital channel fleets. The emotional tone is authoritative, composed, and encouraging—replacing the chaos of raw platform consoles with structured hierarchy, calm emerald governance, and uncompromising typographic legibility.

## Colors

The palette leverages a crisp, daylight-calibrated surface system paired with deliberate semantic signals:

- **Primary Emerald (`#16a34a`)**: Represents health, operational balance, completed synchronization, active streaming statuses, and primary workflow triggers. Never diluted across background fills; applied to primary interaction targets, verified channel tags, and key performance confirmations.
- **Secondary Slate/Black (`#0f172a`)**: Provides architectural weight across headers, key metrics, and navigational pillars. Body text rests at `#0f172a` for absolute readability against white canvases.
- **Crimson Red (`#dc2626`)**: An intentional anomaly color reserved strictly for **pending badges**, **delayed sync progress bars**, copyright flags, and bottleneck states requiring managerial intervention. By reserving crimson for pending and alert states rather than routine branding, the eye instantly spots operational friction.
- **Surfaces & Neutrals**: 
  - Base canvas: `#ffffff`
  - Secondary card containers: `#f8fafc`
  - Subtle dividers and table row borders: `#f1f5f9`
  - Structural card outlines and form strokes: `#e2e8f0`
  - Muted secondary metadata: `#64748b`

## Typography

The typography strategy leverages **Plus Jakarta Sans** for headlines, metrics, and labels to infuse modern geometry and confident legibility, while **Inter** anchors dense narrative data, tabular items, and forms for maximum optical reading speed.

- **KPIs & Channel Metrics**: Rendered exclusively in `stat-metric` or `display-lg` using `font-weight: 800` to deliver immediate data parsing even when viewed quickly or on ambient dashboard displays.
- **Numbers & Metrics**: Tabular figures (`font-variant-numeric: tabular-nums`) must be enabled on all numerical data columns, subscriber counts, and revenue tallies to prevent visual jitter across dynamic updates.
- **Micro-labels**: Uppercase styling with slight positive letter spacing is strictly applied to status pill badges and table category titles to separate meta indicators from row values.

## Layout & Spacing

The layout model follows a structured 12-column responsive fluid grid anchored by a fixed left-hand navigation sidebar (260px) on desktop viewports.

- **Desktop (1280px+)**: 12-column layout, 2rem (`margin`) screen inset, 1.5rem (`gutter`) inter-column spacing. Main dashboard views use standard 3-column metric card rows and 2-column channel feeds.
- **Tablet (768px - 1279px)**: 8-column layout, 1.5rem margins, 1rem gutters. Left-hand sidebar collapses to an icon dock (72px). Metric cards re-flow into 2x2 grids.
- **Mobile (<768px)**: 4-column layout, 1rem (`margin-mobile`), 0.75rem (`gutter-mobile`). Navigation collapses into a top bar with sheet drawer. Metric grids switch to single-column or horizontal swipeable snapshots.

Internal card padding respects an unbending hierarchy: compact control cells utilize `space-md` (1rem), standard dashboard cards utilize `space-lg` (1.5rem), and major table containers utilize `space-xl` (2rem) bounding padding.

## Elevation & Depth

Visual separation is constructed using **low-contrast outlines** and **subtle tonal layering**, preventing murky drop shadows from cluttering high-density analytical screens:

- **Level 0 (Canvas)**: Crisp `#ffffff` canvas with selective panels dipping to `#f8fafc` to ground utility sidebars and table header rows.
- **Level 1 (Cards & Data Panels)**: Flat `#ffffff` background bounded by a crisp 1px border (`#e2e8f0`). No default shadow; separation is achieved by edge contrast against adjacent gray surfaces or canvas spacing.
- **Level 2 (Interactive Cards / Hover)**: When a channel card or row item is hovered, it gains a feather-light ambient elevation: `0 4px 12px -2px rgba(15, 23, 42, 0.05), 0 2px 6px -1px rgba(15, 23, 42, 0.03)` with border shifting to `#cbd5e1`.
- **Level 3 (Modals, Overlays & Flyouts)**: Elevated floating surfaces utilize `0 20px 25px -5px rgba(15, 23, 42, 0.08), 0 8px 10px -6px rgba(15, 23, 42, 0.04)` bordered by `#e2e8f0`, preserving structural crispness over background backdrops.

## Shapes

The design system maintains an inviting, contemporary silhouette using deliberate rounded geometry:

- **Standard Cards & Metric Modules**: Use `rounded-xl` (1rem / 16px) to frame data sets cleanly without feeling severe.
- **Hero Containers & Media Preview Blocks**: Use `rounded-2xl` (1.5rem / 24px) for prominent spotlight modules, channel switcher panes, and master analytics panels.
- **Interactive Elements**: Buttons, text input fields, drop-down triggers, and search bars adhere to `rounded-lg` (0.5rem / 8px).
- **Badges, Tags & Avatars**: Channel platform badges and operational status tags leverage continuous full-pill geometry (`rounded-full`) to immediately distinguish contextual metadata from square-edged cards and rectangular data inputs.

## Components

### Buttons
- **Primary**: Background `#16a34a`, text `#ffffff`, hover `#15803d`, active `#166534`. Height 40px (desktop), padding 0.75rem 1.25rem, `rounded-lg`, font weight 600.
- **Secondary / Outline**: Background `#ffffff`, border 1px solid `#e2e8f0`, text `#0f172a`, hover background `#f8fafc` with border `#cbd5e1`.
- **Destructive / Urgent Action**: Background `#dc2626`, text `#ffffff`, hover `#b91c1c`. Used sparingly for account disconnects or hard channel resets.

### Chips & Badges
- **Status Indicator Accent (Pending)**: Background `#fef2f2`, border 1px solid `#fecaca`, text `#dc2626`, font size 11px, bold, uppercase.
- **Status Indicator (Active / Synced)**: Background `#f0fdf4`, border 1px solid `#bbf7d0`, text `#16a34a`, font size 11px, bold, uppercase.
- **Platform Identifier Chips**: YouTube (`#fee2e2` / text `#991b1b`) and Instagram (`#fdf2f8` / text `#9d174d`) with corresponding inline SVG platform icons.

### Progress Bars
- **Pending / Backlog Sync Bar**: Background container `#f1f5f9`, fill indicator `#dc2626`, height 6px, rounded full. Indicates sync delays, queued uploads, or pending compliance approvals.
- **Completed / Standard Progress Bar**: Fill indicator `#16a34a`.

### Cards & Metric Panels
- Base `#ffffff`, 1px solid `#e2e8f0`, `rounded-xl`, padding 1.5rem. Metric value displayed in bold `stat-metric` (`#0f172a`) with label in `label-md` (`#64748b`) resting directly above. Top-right accommodates platform chips or trend direction arrows.

### Data Tables
- Header row uses `#f8fafc` background with 1px bottom border `#e2e8f0`, text in uppercase `label-sm` (`#64748b`).
- Alternating data rows rest on `#ffffff` with hover state shifting to `#f8fafc`. Row borders are crisp 1px `#f1f5f9`. 
- Numerical columns right-align with tabular figures enabled.

### Form Inputs & Search
- Surface `#ffffff`, border 1px solid `#e2e8f0`, height 40px, padding 0.5rem 0.875rem, `rounded-lg`. 
- Focus state: border color `#16a34a`, outline 2px solid rgba(22, 163, 74, 0.15). Placeholder text in `#94a3b8`.

### Checkboxes & Radios
- Size 18px x 18px. Border 1.5px solid `#cbd5e1`, `rounded` (4px for checkboxes, full for radios). Checked state fills `#16a34a` with crisp white check mark or dot.
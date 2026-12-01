---
name: Plateforme Civique de Surveillance et d'Alerte Hydrologique
colors:
  surface: '#f8f9ff'
  surface-dim: '#c9dcf5'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eef4ff'
  surface-container: '#e4efff'
  surface-container-high: '#dae9ff'
  surface-container-highest: '#d1e4fe'
  on-surface: '#091d2f'
  on-surface-variant: '#414750'
  inverse-surface: '#203245'
  inverse-on-surface: '#e9f1ff'
  outline: '#717781'
  outline-variant: '#c1c7d2'
  surface-tint: '#0261a2'
  primary: '#005087'
  on-primary: '#ffffff'
  primary-container: '#1769aa'
  on-primary-container: '#d4e6ff'
  inverse-primary: '#9dcaff'
  secondary: '#49607c'
  on-secondary: '#ffffff'
  secondary-container: '#c7dfff'
  on-secondary-container: '#4b637e'
  tertiary: '#00575e'
  on-tertiary: '#ffffff'
  tertiary-container: '#00717a'
  on-tertiary-container: '#95f3ff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d1e4ff'
  primary-fixed-dim: '#9dcaff'
  on-primary-fixed: '#001d36'
  on-primary-fixed-variant: '#00497c'
  secondary-fixed: '#d1e4ff'
  secondary-fixed-dim: '#b0c9e8'
  on-secondary-fixed: '#011d35'
  on-secondary-fixed-variant: '#314863'
  tertiary-fixed: '#8af2ff'
  tertiary-fixed-dim: '#56d8e6'
  on-tertiary-fixed: '#001f23'
  on-tertiary-fixed-variant: '#004f56'
  background: '#f8f9ff'
  on-background: '#091d2f'
  surface-variant: '#d1e4fe'
typography:
  headline-xl:
    fontFamily: Inter
    fontSize: 2rem
    fontWeight: '700'
    lineHeight: 2.5rem
    letterSpacing: -0.02em
  headline-xl-mobile:
    fontFamily: Inter
    fontSize: 1.5rem
    fontWeight: '700'
    lineHeight: 2rem
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Inter
    fontSize: 1.5rem
    fontWeight: '600'
    lineHeight: 2rem
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 1.25rem
    fontWeight: '600'
    lineHeight: 1.75rem
  headline-md:
    fontFamily: Inter
    fontSize: 1.125rem
    fontWeight: '600'
    lineHeight: 1.5rem
  body-lg:
    fontFamily: Inter
    fontSize: 1rem
    fontWeight: '400'
    lineHeight: 1.5rem
  body-md:
    fontFamily: Inter
    fontSize: 0.875rem
    fontWeight: '400'
    lineHeight: 1.25rem
  body-sm:
    fontFamily: Inter
    fontSize: 0.75rem
    fontWeight: '400'
    lineHeight: 1rem
  label-lg:
    fontFamily: Inter
    fontSize: 0.875rem
    fontWeight: '600'
    lineHeight: 1.25rem
    letterSpacing: 0.01em
  label-md:
    fontFamily: Inter
    fontSize: 0.75rem
    fontWeight: '600'
    lineHeight: 1rem
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Inter
    fontSize: 0.6875rem
    fontWeight: '700'
    lineHeight: 0.875rem
    letterSpacing: 0.04em
  metric-numeral:
    fontFamily: Inter
    fontSize: 1.75rem
    fontWeight: '700'
    lineHeight: 2rem
    letterSpacing: -0.02em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-desktop: 1.5rem
  margin: 1rem
  margin-desktop: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 0.75rem
  space-lg: 1rem
  space-xl: 1.5rem
  space-2xl: 2rem
---

## Brand & Style

The design system projects unyielding operational integrity, institutional trust, and high-density geospatial clarity. Designed specifically for critical monitoring and disaster-risk governance, the interface rejects decorative distraction in favor of rapid, unambiguous legibility under high-stress crisis scenarios.

The aesthetic fuses civic-tech functionalism with modernized situational command centers:
- **Authority and Dependability:** Grounded in formal institutional blues and structured data panels that evoke technical precision and meteorological authority.
- **Cognitive Optimization:** High-contrast hierarchy ensures emergency managers, hydrological engineers, and municipal field teams parse threat levels, rainfall metrics, and sensor statuses within seconds.
- **Precision Engineering:** Subtle structural boundaries, compact data typography, and restrained interactive states prevent visual fatigue across 24/7 command center displays and mobile field audits.

## Colors

The color palette is calibrated for high-clarity data dashboards, cartographic overlays, and immediate threat tier recognition.

- **Primary (`#1769AA` - Intelligence Blue):** Applied to key interactive controls, active filter pills, navigational highlights, and primary actions.
- **Secondary (`#102A43` - Deep Navy):** Anchors headers, persistent navigation rails, structural panel boundaries, and authoritative data frames.
- **Tertiary (`#27B7C5` - Water Cyan):** Reserved for hydrological metrics, rainfall volume indicators, telemetry sensor badges, and live river basin readouts.
- **System Neutral (`#62748A`):** Manages secondary metadata, axis labels, and supporting tabular content.
- **Surfaces & Borders:** The default canvas background uses clean `#F4F7FA`, contrasted against crisp `#FFFFFF` cards bounded by `#DFE7EF`.
- **Alert Tiers:**
  - *Nominal Vert (`#168F83`):* Validated safe conditions, normal river thresholds, operational sensors.
  - *Vigilance Jaune / Alerte Orange (`#F2B544`):* Rising water tables, impending rain, field inspection required.
  - *Danger Rouge (`#D64545`):* Overflow threshold breach, critical evacuation trigger, active flash flood alert.

## Typography

Inter serves as the unified typographic engine across all contexts. Its tall x-height, neutral aperture, and robust tabular numeric rendering ensure flawless scannability across hydrological charts, telemetry feeds, and emergency alerts.

- **Numerals & Metrics:** Tabular figures (`tnum`) must be enforced on data grids, coordinates, millimetric rain gauges, and sensor status counters to preserve vertical alignment.
- **Status Badges & Labels:** Handled through compact uppercase or semi-bold styling (`label-sm`, `label-md`) with deliberate positive tracking to avoid optical blur in low-light tactical environments.
- **Headlines:** Clean and structural, favoring restrained weights (`600` and `700`) to maintain a serious, civic presence without consuming unnecessary layout real estate.

## Layout & Spacing

The layout utilizes an information-dense, modular grid engineered for split views, map dashboards, and synchronized multi-panel telemetry.

- **Grid Architecture:** 12-column layout on desktop viewports with a 1.5rem gutter; dynamically shifts to a 4-column stack on mobile devices.
- **Map-Centric Splitting:** The command screen prioritizes a persistent split between cartographic views (minimum 60% viewport width) and collapsible data inspector drawers (40% width).
- **Rhythm & Compaction:** Spacing tokens prioritize compact density (`space-xs` to `space-md`) within operational panels and table cells to avoid scrolling during active emergency operations.
- **Breakpoints:**
  - `mobile`: `< 768px` (single stacked column, floating map bottom-sheet)
  - `tablet`: `768px - 1024px` (adaptive 8-column hybrid, side drawer)
  - `desktop`: `> 1024px` (full 12-column situational layout with fixed auxiliary sidebars)

## Elevation & Depth

Visual depth follows a low-elevation, structural approach. Because maps and analytical charts contain dense color spectrums, excessive blur shadows create visual clutter. Instead, hierarchy is established primarily through 1px border frames (`#DFE7EF`) combined with precise, subtle ambient occlusions.

- **Level 0 (Base Canvas):** Background `#F4F7FA`, flat without elevation.
- **Level 1 (Operational Cards & Panels):** Surface `#FFFFFF`, border `1px solid #DFE7EF`, shadow `0 1px 3px rgba(16, 42, 67, 0.05)`.
- **Level 2 (Dropdowns, Floating Map Controls & Overlays):** Surface `#FFFFFF`, border `1px solid #DFE7EF`, shadow `0 4px 12px rgba(16, 42, 67, 0.08)`.
- **Level 3 (Emergency Modals & Critical Incident Drawers):** Surface `#FFFFFF`, border `1px solid #102A43`, shadow `0 12px 32px rgba(16, 42, 67, 0.16)`.

## Shapes

The design system enforces a controlled, technical geometry (`roundedness: 1`).

- **Base Radius (`0.25rem`):** Applied to buttons, inputs, data badges, table cells, and command indicators. This maintains a sharp, instrument-like silhouette that communicates computational precision.
- **Card and Container Radius (`0.5rem` / `rounded-lg`):** Reserved for perimeter dashboard cards, map modules, and modal containers.
- **Pill Exception:** Pure circular radius (`9999px`) is applied strictly to live pulse indicators (e.g., active telemetry radio pings, danger pulse dots). All structural UI elements remain rectangular with soft 4px corners.

## Components

### Buttons
- **Primary:** Background `#1769AA`, text `#FFFFFF`, border `1px solid #1769AA`. Hover state deepens to `#102A43`. Height: 36px (compact default) or 44px (field/touch). Radius: `0.25rem`.
- **Secondary:** Surface `#FFFFFF`, text `#172B4D`, border `1px solid #DFE7EF`. Hover background `#F4F7FA`.
- **Emergency Action:** Background `#D64545`, text `#FFFFFF`. Hover `#B33232`. Used exclusively for direct alert broadcasts and evacuation orders.

### Status Badges & Alert Chips
- Displayed with an inline 6px status dot and bold, condensed label text.
- **Nominal Vert:** Background `rgba(22, 143, 131, 0.1)`, text `#168F83`, border `1px solid rgba(22, 143, 131, 0.25)`.
- **Vigilance Jaune:** Background `rgba(242, 181, 68, 0.12)`, text `#946300`, border `1px solid rgba(242, 181, 68, 0.4)`.
- **Danger Rouge:** Background `rgba(214, 69, 69, 0.12)`, text `#D64545`, border `1px solid rgba(214, 69, 69, 0.3)`.

### Cards & Metrics Modules
- White surface `#FFFFFF`, crisp 1px `#DFE7EF` perimeter, 12px inner padding.
- Metric cards feature an accent top border (2px) tinted according to threat level or sensor category (`#27B7C5` for hydrometry).

### High-Density Data Tables
- Alternating row zebra striping is rejected; use subtle row-bottom lines (`1px solid #F4F7FA`).
- Row hover transitions to `#F4F7FA`.
- Numeric columns right-aligned with `Inter` tabular numeral styling.
- Compact cell height (36px default) to maximize visible data points without page scrolling.

### Map Controls & Legends
- Floating white cards (`#FFFFFF`) with 1px `#DFE7EF` outline and Level 2 elevation.
- Layer toggles employ tight switches or segmented control chips with high-contrast active states in `#1769AA`.
- Map legend presents continuous color ramps for precipitation (mm/h) and threshold markers for critical basin water heights.

### Input Fields
- Height 36px, background `#FFFFFF`, border `1px solid #DFE7EF`, text `#172B4D`.
- Focus ring: `2px solid rgba(23, 105, 170, 0.25)` with border `#1769AA`.
# Expo Design System

A design system for [Expo](https://expo.dev) — the open-source platform for building universal native apps for iOS, Android, and web. Built from `uploads/DESIGN.md`, a detailed analysis of Expo's visual language.

---

## Source Materials

| Source | Notes |
|--------|-------|
| `uploads/DESIGN.md` | Primary source — detailed visual + component analysis of expo.dev |

No live Figma, GitHub repo, or codebase was attached. The entire system was derived from the DESIGN.md specification. Provide access to the [expo/expo GitHub repo](https://github.com/expo/expo) or the Figma file for higher fidelity.

---

## Product Context

Expo is a developer platform — a set of tools, libraries, and services for building React Native apps. Its primary surfaces are:

- **expo.dev** — marketing site, docs, dashboard
- **Expo Go** — the companion iOS/Android app
- **EAS (Expo Application Services)** — build, submit, update infrastructure

The design language is deliberately premium and confidence-radiating, positioned as "what developer tools look like when they care as much about polish as the apps they help you build."

---

## Content Fundamentals

**Voice**: Terse. Declarative. Confident without being loud. Never uses exclamation marks in UI chrome. Reads like a senior engineer speaking clearly, not a startup hyping itself.

**Tone**: Professional, developer-native. Technical terms used correctly and without over-explanation. Trusts the reader.

**Person**: Second-person ("your app", "you can deploy", "your team"). Not "we" and not third-person.

**Casing**: Sentence case everywhere. Never Title Case in body copy. ALL CAPS only for small metadata labels (12px, monospaced, e.g. `SDK · TSX · BASH`).

**Emoji**: Never used in UI chrome. Reserved for community/social channels only.

**Brand name**: Always lowercase "expo" in running text. "Expo" at sentence start only.

**Example headlines**:
- "Build once, run everywhere."
- "Ship with confidence."
- "Zero-config cross-platform apps."
- "Start a new project"
- "Read the docs"

---

## Visual Foundations

### Colors
Strictly monochromatic interface. Color appears only in product screenshots and the React universe illustration — never in chrome or UI decoration.

- **Page background**: Cloud Gray `#f0f0f3` — cool off-white with faint blue-violet tint
- **Card surface**: Pure White `#ffffff` — creates the two-tone "lifted" system
- **Headlines**: Expo Black `#000000` — maximum authority on light canvas
- **Body text**: Near Black `#1c2024` — slightly softer for extended reading
- **Secondary text**: Slate Gray `#60646c` — the workhorse, 305 uses
- **Tertiary text**: Silver `#b0b4ba` — metadata, placeholder, receded
- **Links**: Link Cobalt `#0d74ce` — trustworthy, saturated, unambiguous
- **Borders**: Border Lavender `#e0e1e6` (cards), Input Border `#d9d9e0` (interactive elements)

**Gradient policy**: None. The absence of gradients IS the design decision. Visual richness comes from product screenshots and careful shadow layering.

### Typography
One typeface: **Inter** (400–900). JetBrains Mono for all code.

- Display headlines: 64px / weight 900 / letter-spacing −3px / line-height 1.10
- Section heads: 48px / weight 600 / letter-spacing −2px
- Body: 16–18px / weight 400 / line-height 1.40
- The extreme negative tracking at display scale is the single most distinctive typographic move

### Geometry
Pill-shaped everything. Buttons, tabs, badges, avatars — all use generously rounded or fully pill-shaped corners. This contradicts typical sharp-edged developer-tool aesthetics and creates Expo's "approachable premium" feel.

| Use | Radius |
|-----|--------|
| Tags, small inline | 4px |
| Buttons, inputs | 6px |
| Standard cards | 8px |
| Feature panels, tabs | 16px |
| Image/video containers | 24px |
| Hero CTAs, badges | 32–36px |
| Primary buttons, pills | 9999px |

### Spacing
Base unit 8px. Gallery-like vertical pacing — 96px+ between major sections. The generous whitespace IS the primary design element: each feature gets its own "room."

### Elevation
Whisper-soft shadows. Primary depth mechanism is background-color contrast (white card on Cloud Gray), not shadow. Shadows appear only as gentle lifts on hover or for floating elements.

### Animation
Subtle. CSS transitions at 0.15–0.20s ease. `translateY(-2px)` on card hover. No bounce, no spring, no infinite loops. Reduced motion always respected.

### Imagery
Product screenshots are the only color in the interface. Shown in device frames (phone, tablet, web). Rounded corners (24px) on all media containers. Dark-UI screenshots against the light canvas provide natural contrast.

### Iconography
No dedicated icon library detected in source material. UI elements use text, badges, and product screenshots rather than decorative icons. If icons are needed, a minimal-stroke system (e.g. Lucide Icons) at 16–20px matches the design weight.

---

## File Index

```
styles.css                         Global CSS entry point (imports only)
tokens/
  fonts.css                        Inter + JetBrains Mono (Google Fonts)
  colors.css                       All color tokens + semantic aliases
  typography.css                   Font sizes, weights, line heights, tracking
  spacing.css                      8px scale + semantic aliases
  elevation.css                    Shadow tokens (L0–L4)
  radii.css                        Border radius scale + semantic aliases
assets/
  expo-wordmark.svg                Expo wordmark (text logo)
  expo-icon.svg                    Expo icon mark
components/
  core/                            Button, Card, Badge, Tag, Input, CodeBlock, StatusBadge, Avatar
  navigation/                      NavBar, Tabs
guidelines/
  colors-primary.card.html         Primary & surface colors
  colors-neutrals.card.html        Neutral gray scale
  colors-semantic.card.html        Accent & semantic colors
  colors-aliases.card.html         Semantic CSS token map
  type-display.card.html           Display & heading type scale
  type-body.card.html              Body & caption type scale
  type-mono.card.html              JetBrains Mono specimens
  spacing.card.html                8px spacing scale visualization
  elevation.card.html              Shadow elevation levels
  radii.card.html                  Border radius scale
  brand-logo.card.html             Logo on all surfaces
  brand-voice.card.html            Copy & tone principles
ui_kits/
  website/index.html               Interactive Expo marketing homepage
readme.md                          This file
SKILL.md                           Agent skill definition
```

---

## Components

| Component | Description |
|-----------|-------------|
| `Button` | `variant`: default / dark / ghost / link. `pill` for CTA shape. `size`: sm/md/lg |
| `Card` | Container with variant (default/dark/ghost), radius, shadow |
| `Badge` | Status/category pill. Variants: default/dark/preview/warning/success |
| `Tag` | Dismissible label chip with optional `onRemove` |
| `Input` | Text input with label, hint, error states |
| `CodeBlock` | JetBrains Mono code display with filename + language header |
| `StatusBadge` | "All Systems Operational" nav badge. Statuses: operational/degraded/outage |
| `Avatar` | Circular avatar with image or initials fallback |
| `NavBar` | Sticky blurred nav with logo, links, statusBadge, CTA slots |
| `Tabs` | Pill or rounded tab switcher; active = black fill |

---

## Caveats

- **Fonts**: Using Google Fonts CDN for Inter and JetBrains Mono. For production, host locally.
- **Logos**: SVG approximations. Request the official Expo brand kit for production-accurate assets.
- **No codebase access**: System derived from DESIGN.md only. Connecting to `github.com/expo/expo` would allow higher-fidelity component recreation.

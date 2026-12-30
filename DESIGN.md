---
name: LegalRAG
description: A legal research tool where every citation opens the Act beside the answer.
colors:
  rail: "#0a4650"
  rail-up: "#12606c"
  rail-ink: "#cfe6e8"
  ink: "#13262b"
  muted: "#4c6167"
  line: "#d3dedf"
  wash: "#eff5f5"
  gold: "#ffb627"
  marker: "#ffdb8f"
  warn: "#8a4100"
  warn-wash: "#fff1de"
  bad: "#ad1d1a"
  bad-wash: "#fdecea"
  bns: "#b50f5b"
  bns-wash: "#fceef4"
  bnss: "#0a5fa5"
  bnss-wash: "#ebf4fc"
  bsa: "#2c7234"
  bsa-wash: "#ecf6eb"
typography:
  title:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: 700
  heading:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: 600
  body:
    fontFamily: Inter
    fontSize: 16px
    lineHeight: 1.6
rounded:
  sm: 4px
  md: 8px
  lg: 12px
components:
  button-primary:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: 40px
  citation:
    backgroundColor: "{colors.bns-wash}"
    textColor: "{colors.bns}"
    rounded: "{rounded.sm}"
---

# Design System: LegalRAG

## Overview

A calm white working surface beside a deep peacock rail. Strong colour appears only where it tells the reader something, mainly which Act they are looking at.

## Colors

Peacock is the app itself. Marigold is the main action, the current page and, in a paler shade, words matched in the Act. Each Act owns one colour: BNS pink, BNSS blue, BSA green. Set `data-act="bns|bnss|bsa"` on an element and use `--act` and `--act-wash`.

**The Act Colour Rule.** Pink, blue and green always mean an Act, never decoration.

**The Words First Rule.** A check result always has an icon and words. Colour alone never carries it.

## Typography

Inter throughout. Body text is 16px, with lines of at most 72 characters. Headings use sentence case. Nothing on screen is smaller than 13px.

## Layout

From 1024px the Act opens beside the answer, and the rail folds to icons below 1280px while it is open. Below 1024px the Act opens on top and the rail becomes a menu. The question box stays at the foot of the answer.

## Elevation & Depth

Flat. Separate areas with fills and hairlines, not shadows. Pop-ups sit on a dark overlay.

## Shapes

Rounded corners of 4, 8 or 12px. Bands that hold an Act colour are square inside a rounded outer shape.

## Components

- `.btn`, `.btn-primary`, `.btn-icon` for actions. `aria-pressed="true"` shows the chosen option.
- `.cite` for a cited section in an answer. It turns solid while its section is open.
- `.act-tag` for a section label, `.check` for a quote result, `.field` for text inputs.

## Do's and Don'ts

- Do say what a check proves and what it does not.
- Do keep the Act text the same size as the answer.
- Don't add gradients, glows, badges, uppercase labels or cards inside cards.
- Don't use marigold for warnings; use `warn` with an icon.

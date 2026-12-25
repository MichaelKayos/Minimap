---
stage: verify
---

# 09: Der Arbeits-Thread der Vorschau lädt nur seine Texte

**What to build:** `render.worker` enthält nur noch die Texte, die er beim Darstellen von Markdown braucht, statt beider vollständiger Kataloge.

**Type:** task

**Status:** needs-triage

Plan: [Einstieg der Oberfläche verkleinern](../specs/einstieg-verkleinern.md)

**Anforderungen:** A9

## Entwurf

- `src/renderer/src/preview/markdown.ts` ruft `messagesFor(language).files.markdown` auf und zieht damit alles herein. Es importiert künftig nur `files` aus `de/files.ts` und `en/files.ts`.
- Gemessen: 1.112.703 auf 383.894 Bytes.

## Abnahmekriterien

- [x] Der gebaute `render.worker` hat höchstens 450.000 Bytes
  - Prüfung: standard · Größe nach `npm run build` · manual
  - Beleg: befehl · `npm run build`: 383.569 Bytes · 9477f9015
- [x] Die Vorschau zeigt ihre eigenen Texte in Deutsch und Englisch wie vorher
  - Prüfung: standard · bestehende Tests der Vorschau in beiden Sprachen · `tests/unit/renderer/src/preview/`
  - Beleg: test · `tests/unit/renderer/src/preview/` bestanden (mit der Handyseite 533 Tests) · 9477f9015

## Comments

- 2026-12-25, umgesetzt (`7535cd5d3`). `Entwurf grün` auf `9477f9015`.

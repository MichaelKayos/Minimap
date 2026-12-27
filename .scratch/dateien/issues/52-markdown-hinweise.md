---
stage: verify
---

# 52: Callouts und klappbare Hinweise

**What to build:** GitHub- und Obsidian-Hinweise erhalten Beschriftung und dezente Gestaltung.

**Type:** task

**Blocked by:** 45

**Status:** ready-for-agent

M2 · Markdown-Elemente · [Spezifikation, Q19, Q75](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Alle Typen aus Q19 sind durch Text erkennbar. Klappsyntax respektiert den Anfangszustand.
- [x] Normales Zitat, unbekannter Typ und verschachtelte Liste bleiben lesbar. Aufklappen per Tastatur testen.

## Comments

- 216145ef1 gebaut in Welle 8, Prüfung am Ende.
- 53 gezielte Tests, Chromium und WebKit mit allen Themes bei 200 % CSS-Zoom, inklusive Klappen und Tastaturbedienung.
- 13. Dezember 2026 · Alle Arten, Tastatur und Themes in markdown-callouts.test.ts und markdown-theme.web.mjs geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

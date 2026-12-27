---
stage: verify
---

# 58: Abschnitte ein- und ausklappen

**What to build:** Überschriften erhalten Aktionen für Faltung, Kopie und Quelltextsprung.

**Type:** task

**Blocked by:** 57

**Status:** ready-for-agent

M3 · Navigation · [Spezifikation, Q26, Q27, Q72](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Einzeln, vollständig und bis zur Ebene falten. Verborgene Abschnitte zählen und den Zustand je Datei merken.
- [x] Geschachtelte Überschriften per Tastatur bedienen. Abschnittskopie enthält verborgene Inhalte und Sprünge öffnen die Vorfahren.

## Comments

- 227344c0a gebaut in Welle 6, Prüfung am Ende.
- c42acf069 behebt TS2339 aus dem gemeinsamen Typcheck für EnvironmentView.drawer.test.ts:119. Die 16 Drawer-Tests, 12 Einstellungstests und beide Chromium-Prüfungen bestanden.
- 13. Dezember 2026 · Abschnitte, Kopie, Klappen und Tastatur in FilePreview.sections.test.ts und markdown-sections.web.mjs geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

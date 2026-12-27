---
stage: verify
---

# 51: Mermaid lesen und exportieren

**What to build:** Diagramme lassen sich vergrößern, verschieben und als Quelle prüfen.

**Type:** task

**Blocked by:** 45

**Status:** ready-for-agent

M2 · Markdown-Elemente · [Spezifikation, Q18, Q81, Q84](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Theme, Vollbild, Quellkopie sowie SVG- und PNG-Export sind verfügbar. Fehler zeigen Grund und verfügbare Position.
- [x] Gültige, ungültige und sehr breite Diagramme offline prüfen. Aktive Inhalte und externe Abrufe bleiben gesperrt.

## Comments

- 8e9f2cae1 gebaut in Welle 8, Prüfung am Ende.
- 106 gezielte Unit-Tests, Chromium offline, Export in temporärem Ordner. Der Integrationsstand korrigiert TS4111 für die Metadaten von Code und Tabellen. Offener ESLint-Befund beim Zwischenlauf in DiagramTools.vue:32 (vue/no-mutating-props).
- 9fd3b9f9d beseitigt die Prop-Mutation. Gezieltes ESLint und Nachtest erfolgreich.
- 13. Dezember 2026 · Mermaid offline in markdown-diagram.web.mjs, Exporte in export-diagram.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

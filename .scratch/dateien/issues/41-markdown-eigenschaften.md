---
stage: verify
---

# 41: Titel und Eigenschaften lesbar darstellen

**What to build:** Die erste H1 und klappbare YAML-Eigenschaften geben Orientierung.

**Type:** task

**Blocked by:** 37

**Status:** ready-for-agent

M1 · Reader · [Spezifikation, Q22, Q68, Q76](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Gleiche Titel erscheinen einmal. Lesezeit und Wortzahl sind optional. Typisierte Werte und Rohdaten sind schreibgeschützt.
- [x] Leeres Dokument, fehlende H1, ungültiges YAML und übereinstimmende Titel in der Galerie prüfen.

## Comments

- e148d5b5d gebaut in Welle 4, Prüfung am Ende.
- 13. Dezember 2026 · Titel, YAML und Rückfall in document-header.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

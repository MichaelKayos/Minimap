---
stage: verify
---

# 57: Gliederung und Abschnittspfad

**What to build:** Die rechte Leiste folgt dem aktuellen Abschnitt und springt zu Überschriften.

**Type:** task

**Blocked by:** 35, 38

**Status:** ready-for-agent

M3 · Navigation · [Spezifikation, Q9, Q10, Q73](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Kurze Dokumente starten ohne Leiste. Schmale Felder nutzen ein Overlay. Pfad, Fortschritt und Sprung zum Anfang bleiben erreichbar.
- [x] Doppelte Titel, übersprungene Ebenen und Größenwechsel im Glossar prüfen.

## Comments

- 6176d58a3 gebaut in Welle 5, Prüfung am Ende.
- 2c6bad018, 432131518 und 6176d58a3. 67 gezielte Tests und drei Chromium-Prüfungen nach Editorintegration. Über das echte Glossar mit doppelten Zielen, schmalem Feld und Tastatur geprüft.
- 13. Dezember 2026 · Gliederung mit echtem Glossar in markdown-outline.web.mjs geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

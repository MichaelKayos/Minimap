---
stage: verify
---

# 38: Dokumentaktionen in einer Leiste bündeln

**What to build:** Pfad, Modus und Aktionen bleiben in schmalen Feldern erreichbar.

**Type:** task

**Blocked by:** 37

**Status:** ready-for-agent

M1 · Reader · [Spezifikation, Q4, Q62, Q63, Q71, Q72, Q73](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Bei Platzmangel wechseln nachrangige Aktionen ins Menü. Speicherzustand und Tastaturfokus bleiben sichtbar.
- [x] Bei 320, 600, 900 und 1200 px mit langen deutschen und englischen Dateinamen prüfen, dass Hover den Text nicht verschiebt.

## Comments

- 484d53761 gebaut in Welle 4, Prüfung am Ende.
- 48 Unit-Tests und vier Browserläufe über DE und EN mit je vier Breiten grün. 495f98090 korrigiert die Typisierung im Browsertest. Zwischenstand quality:change am 5a90d908b meldet FilePreviewBar.vue:71, kognitive Komplexität 22.
- Im ersten Electron-Lauf blieben Dateiname und Vergrößern bei schmalen Feldern verborgen. 9beac0f1d hält beide erreichbar. Chromium bei 240, 320, 350 und 500 px sowie die unveränderten Electron-Fälle 87, 90 und 97 bestanden im Nachtest.
- 13. Dezember 2026 · Leiste auf Deutsch und Englisch ab 240 px in markdown-toolbar.web.mjs geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

---
stage: verify
---

# 50: Bilder im Dokument vergrößern

**What to build:** Ein integrierter Betrachter zeigt freigegebene Bilder in Originalgröße oder eingepasst.

**Type:** task

**Blocked by:** 48

**Status:** ready-for-agent

M2 · Markdown-Elemente · [Spezifikation, Q17, Q75](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Zoom, Verschieben, Wechsel, Kopie und Explorer-Sprung für lokale Bilder funktionieren. Titel erscheint als Bildunterschrift.
- [x] Mit Tastatur durch mehrere Bilder wechseln. Esc stellt den Ausgangsfokus wieder her und überspringt gesperrte Quellen.

## Comments

- d4755ee29 gebaut in Welle 9, Prüfung am Ende.
- Drei Chromium-Prüfungen und acht Integrationstests bestanden. [Bildbetrachter](../assets/markdown-experience/bildbetrachter.png). Die Zwischenablage wurde simuliert. Beim Kopieren gilt eine Grenze von 20 MiB und 16.777.216 Pixeln.
- ESLint meldete no-misused-promises in ImageViewer.vue:45–46. 9fd3b9f9d korrigiert die Zoom-Aktionen, fünf Tests zu Bildern und Diagrammen bestanden.
- 13. Dezember 2026 · Bedienung in markdown-reader.web.mjs, Zwischenablage simuliert. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

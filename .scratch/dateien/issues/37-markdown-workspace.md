---
stage: verify
---

# 37: Lesefläche im Stil von Workspace gestalten

**What to build:** Die Datei öffnet mit der kompakten Typografie und den Abständen von B.

**Type:** task

**Blocked by:** 34, 36

**Status:** ready-for-agent

M1 · Reader · [Spezifikation, Q1, Q6, Q7, Q8, Q61, Q64, Q66, Q69, Q74, Q99](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Ohne eigene Einstellungen gelten volle Breite, 15 px, Zeilenhöhe 1,52 und oben 24 px. Überschriften sind abgestuft und ohne Trennlinien.
- [x] Bei 320 und 1280 px prüfen, dass lange Pfade und breite Blöcke keine horizontale Bewegung des ganzen Feldes erzeugen.

## Comments

- bf04faaf2 gebaut in Welle 3, Prüfung am Ende.
- 13. Dezember 2026 · Vollbreite und lokale Überläufe in markdown.web.mjs und Electron geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

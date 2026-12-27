---
stage: verify
---

# 76: Abweichende Fassungen zusammenführen

**What to build:** Die gemeinsame Basis, der lokale Entwurf und der externe Stand ermöglichen einen Drei-Wege-Vergleich.

**Type:** task

**Blocked by:** 74, 75

**Status:** ready-for-agent

M5 · Dokumentänderungen · [Spezifikation, Q59](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Getrennte Änderungen zur Übernahme anbieten. Bei Überschneidungen Ergebnis bearbeiten lassen und vor Schreiben erneut prüfen.
- [x] Gleiche Zeile, erneute externe Änderung, Löschung und eindeutige Umbenennung testen. Abbrechen erhält beide Fassungen.

## Comments

- 0315ef92b gebaut in Welle 9, Prüfung am Ende.
- 80 gezielte Tests bestanden, fünf plattformspezifische Skips. Nachtest 15/15. Umbenennung nur bei eindeutiger Kennung im selben Ordner. Der Audit meldete MergeChoice als ungenutzten Export und saveNow mit Komplexität 21/21.
- 13. Dezember 2026 · Drei-Wege-Vergleich, Änderung während des Dialogs und Abbruch in FilePreview.merge.test.ts und markdown-merge.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

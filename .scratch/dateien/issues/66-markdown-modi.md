---
stage: verify
---

# 66: Zwischen Lesen, Split und Quelle wechseln

**What to build:** Der Wechsel hält den Bezug zum gerade gelesenen Absatz.

**Type:** task

**Blocked by:** 65

**Status:** ready-for-agent

M4 · Editor · [Spezifikation, Q47, Q48](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Lesen ist voreingestellt. Modusvorgabe, abschaltbarer Doppelklick, Kürzel und Kontextmenü berücksichtigen den letzten Bearbeitungsmodus.
- [x] Absatz mit YAML-Versatz in beiden Richtungen prüfen. Doppelklick auf Links, Checkboxen und Codeaktionen wechselt keinen Modus.

## Comments

- f0a5926dc gebaut in Welle 6, Prüfung am Ende.
- 138 gezielte Tests bestanden mit verlängerter Testfrist. Die kognitiven Komplexitätsbefunde der Vorlagen wurden durch Aufteilung behoben. quality:change am 79f6003dc meldet noch den Explorer-Doppelblock, readPreview und Schätzwerte ohne Coverage.
- Der erste Electron-Lauf erwartete noch „Gerendert“ und maß einen versteckten Absatz. 23cc2323e prüft den Lesemodus und den sichtbaren Inhalt. Im zweiten Lauf bestanden die Fälle 46 und 50 bei gleicher Breitentoleranz.
- 13. Dezember 2026 · Modi, Quellposition und Entwurf in FilePreview.modes.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

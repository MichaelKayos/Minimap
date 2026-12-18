---
stage: verify
---

# 84: Rückmeldung direkt am Text schreiben

**What to build:** Eine Textauswahl öffnet die Eingabe mit Kommentar als Vorgabe.

**Type:** task

**Blocked by:** 81, 83

**Status:** ready-for-agent

M6 · Agenten-Review · [Spezifikation, Q33, Q34, Q35](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Art wählen, speichern und zwischen Randindikator, Markierung und Rückmeldung springen. Abbrechen hinterlässt keine Datei.
- [x] Überlappende Zitate und mehrzeilige Auswahl per Tastatur testen. Die Leseposition bleibt erhalten.

## Comments

- 928b0ea4a gebaut in Welle 11, Prüfung am Ende.
- Vier Browserprüfungen in Chromium und WebKit bei 350 und 1050 px. Zwei Unit-Tests bestanden. Der Webtransport speichert nur im Speicher des Testfensters. Keine echte Session angesprochen.
- 13. Dezember 2026 · Eingabe, Status und Überlappungen in FilePreview.feedback.test.ts und markdown-feedback.web.mjs geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

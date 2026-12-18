---
stage: verify
---

# 83: Rückmeldungen nach Änderungen wiederfinden

**What to build:** Zitat, Kontext, Abschnitt, Zeilen und Version verankern eine Rückmeldung.

**Type:** task

**Blocked by:** 75, 82

**Status:** ready-for-agent

M6 · Agenten-Review · [Spezifikation, Q38](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Eindeutige Verschiebung folgt automatisch. Ähnliche und mehrdeutige Ziele benötigen Bestätigung. Entfernte Zitate bleiben nachvollziehbar.
- [x] Verschieben, Ersetzen, Verdoppeln und Löschen mit demselben Ausgangstext testen.

## Comments

- 90f15a240 gebaut in Welle 9, Prüfung am Ende.
- 33 gezielte Tests nach Integration mit Auswahl und Rücknahme bestanden. Die Quelle der Anker wird auf LF normalisiert. Auswahl und Vergleich verwenden denselben Pfad zur Verankerung.
- 13. Dezember 2026 · Verschobene, unsichere und gelöschte Zitate in review-anchor.test.ts und FilePreview.anchors.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

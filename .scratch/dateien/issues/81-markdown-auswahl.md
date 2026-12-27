---
stage: verify
---

# 81: Textauswahl mit Aktionen ergänzen

**What to build:** Eine abschaltbare Leiste am markierten Text bietet Kopie und Quelltextsprung sowie Platz für Review-Aktionen.

**Type:** task

**Blocked by:** 66

**Status:** ready-for-agent

M6 · Agenten-Review · [Spezifikation, Q26, Q33](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Nach abgeschlossener Auswahl sind Markdown und Klartext getrennt kopierbar. Escape schließt die Leiste.
- [x] Über mehrere formatierte Absätze auswählen und per Tastatur bedienen. Keine Verschiebung des Dokuments.

## Comments

- 5c593bdf4 gebaut in Welle 7, Prüfung am Ende.
- 50 Unit-Tests sowie Chromium und WebKit bestanden. Bei nicht eindeutig auflösbaren Textspannen bleibt die Auswahlleiste verborgen. ESLint meldete use-document-selection.ts:74 no-restricted-syntax. 1ffe74572 bindet Escape über das Befehlsregister ein.
- 13. Dezember 2026 · Auswahl, Entitäten und Tabellen mit document-selection.test.ts und Browserprüfungen geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

---
stage: verify
---

# 70: Formatierungsleiste und Schreibunterstützung

**What to build:** Tastatur und optionale Leiste formatieren die Markdown-Quelle.

**Type:** task

**Blocked by:** 65

**Status:** ready-for-agent

M4 · Editor · [Spezifikation, Q53, Q54](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Aktionen aus Q53 und einzeln abschaltbare Hilfen aus Q54 erhalten Auswahl und Einzug. Kürzel mit dem Befehlsregister abgleichen.
- [x] Verschachtelte Listen, Tabellen-Tab, URL über Auswahl und Rückgängig unter den Plattformbelegungen prüfen.

## Comments

- 295619fcd gebaut in Welle 6, Prüfung am Ende.
- 34 gezielte Tests grün. Die Hilfen gelten pro Editorinstanz. Mod+I hat im Markdown-Editor Vorrang vor der CodeMirror-Syntaxauswahl.
- 13. Dezember 2026 · Formataktionen, Tastenkürzel und Abschalten der Hilfen in markdown-format.test.ts und MarkdownEditor.writing.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

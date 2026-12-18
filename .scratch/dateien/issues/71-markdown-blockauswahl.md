---
stage: verify
---

# 71: Blöcke mit Slash einfügen

**What to build:** Eine durchsuchbare Auswahl fügt Markdown-Vorlagen mit Platzhaltern ein.

**Type:** task

**Blocked by:** 65

**Status:** ready-for-agent

M4 · Editor · [Spezifikation, Q55](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Nur ein Schrägstrich am Anfang einer leeren Zeile öffnet die abschaltbare Liste. Esc verwirft die Auswahl.
- [x] Pfad, Codeblock und laufender Text lösen keine Auswahl aus. Einfügen und Rückgängig per Tastatur testen.

## Comments

- e2c2cb3c8 gebaut in Welle 6, Prüfung am Ende.
- 26 Editor-Tests bestanden. Elf deutsch und englisch benannte Einfügevorlagen sind verfügbar.
- 13. Dezember 2026 · Vorlagen, Pfade, Tastatur und Undo in MarkdownEditor.slash.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

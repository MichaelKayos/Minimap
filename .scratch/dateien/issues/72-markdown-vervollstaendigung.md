---
stage: verify
---

# 72: Links und Sprachen vervollständigen

**What to build:** Beim Schreiben erscheinen passende Pfade, Überschriften, Bilder und Codeblocksprachen.

**Type:** task

**Blocked by:** 62, 65

**Status:** ready-for-agent

M4 · Editor · [Spezifikation, Q57, Q83](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Wikilinks und relative Verweise nutzen die aktuelle Datei als Basis. Vorschläge berücksichtigen den Index und die Umgebung.
- [x] Doppelte Titel, Leerzeichen, fehlende Pfadbasis und Änderung des Index während der Eingabe testen.

## Comments

- 936f637f7 gebaut in Welle 6, Prüfung am Ende.
- 29 gezielte Tests, nach dem Zusammenführen 20 weitere erfolgreiche Prüfungen. Vorschläge greifen maximal drei Sekunden auf die vorhandene Antwort zurück, sofern keine beobachtete Änderung sie verwirft.
- 13. Dezember 2026 · Vervollständigung und Indexwechsel in MarkdownEditor.suggestions.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

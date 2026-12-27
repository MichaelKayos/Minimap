---
stage: verify
---

# 53: Erweiterte Markdown-Syntax darstellen

**What to build:** Die Vorschau liest GFM und zusätzliche Textauszeichnungen aus Q21.

**Type:** task

**Blocked by:** 45

**Status:** ready-for-agent

M2 · Markdown-Elemente · [Spezifikation, Q21, Q81](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Fußnoten mit Vorschau, Markierungen, Definitionen, Hoch- und Tiefstellung sowie Emoji-Kürzel ergänzen die GFM-Basis.
- [x] In Codeblöcken bleiben Kürzel wörtlich. Testfälle prüfen Fußnotenrücksprung, Autolinks und durchgestrichenen Text.

## Comments

- 9fd3b9f9d gebaut in Welle 8, Prüfung am Ende.
- 704df111d und 1264b04d7. 87 gezielte Tests nach der Integration mit Hinweisen. Der Audit meldete previews in markdown-extensions.ts mit kognitiver Komplexität 20 sowie die Doppelung der Sprachindizes. cd699608a trennt die Vorschau und bündelt die Dokumentkataloge. Gezielte Tests und Fallow-Duplikatprüfung bestanden.
- 13. Dezember 2026 · Syntax und Fußnoten in MarkdownView.syntax.test.ts sowie Galerie geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

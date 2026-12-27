---
stage: verify
---

# 62: Wikilinks auflösen und defekte Ziele erklären

**What to build:** Dokumentname, Alias und Abschnitt führen zu eindeutigen Projektzielen.

**Type:** task

**Blocked by:** 59, 61

**Status:** ready-for-agent

M3 · Navigation · [Spezifikation, Q23, Q29](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Mehrdeutige Namen öffnen eine Auswahl. Fehlende Ziele werden markiert, mit Vorschlägen gesammelt und nur bewusst angelegt.
- [x] Gleichnamige Dokumente, Alias mit Abschnitt und fehlende Datei testen. Keine automatische Quelltextänderung.

## Comments

- 37722e92e gebaut in Welle 4, Prüfung am Ende.
- 28 gezielte Tests bestanden. Ungeklärte Wikilinks stehen unter der Vorschau. Zwischenstand quality:change meldet MarkdownView.vue:71 mit kognitiver Komplexität 22.
- 13. Dezember 2026 · Wikilinks, Sprungmarken und relative Ziele mit Linkauflösung und Komponenten geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

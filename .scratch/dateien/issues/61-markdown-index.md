---
stage: verify
---

# 61: Markdown-Verweise lokal indexieren

**What to build:** Ein inkrementeller Index liefert Pfade, Überschriften und Linkbeziehungen ohne Dokumentgraph.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

M3 · Navigation · [Spezifikation, Q28, Q32, Q86](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Einschluss und Ausschluss folgen Q86. Änderungen, Umbenennen und Löschen aktualisieren nur betroffene Einträge.
- [x] Mit .scratch, ignorierten Dateien, Buildordnern und zwei Umgebungen prüfen, dass Ergebnisse getrennt bleiben und beim Schließen freigegeben werden.

## Comments

- 382439ab gebaut in Welle 1, Prüfung am Ende.
- 13. Dezember 2026 · Verzeichnisfilter, Änderungen und Fenstergrenzen in markdown-index.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

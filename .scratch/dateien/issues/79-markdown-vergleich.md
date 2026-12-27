---
stage: verify
---

# 79: Prosa und Quelltext vergleichen

**What to build:** Nutzer wechseln zwischen Wortvergleich und nebeneinander angeordneter Quelle.

**Type:** task

**Blocked by:** 75, 78

**Status:** ready-for-agent

M5 · Dokumentänderungen · [Spezifikation, Q43](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Absätze, Überschriften, Listen und Tabellen zeigen Änderungen mit Textsignalen. Quellansicht enthält Zeilennummern und Hervorhebung.
- [x] Durch Einfügung, Löschung und verschobenen Block navigieren. Wechsel der Darstellung hält die ausgewählte Änderung.

## Comments

- 4b5217d89 gebaut in Welle 9, Prüfung am Ende.
- 17 gezielte Tests, im Nachtest 9/9. Messung der Komplexität in den Vorschaukomponenten und den zwei neuen Logikdateien ohne Überschreitung.
- 13. Dezember 2026 · Beide Darstellungen und gemeinsame Navigation in ComparisonView.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

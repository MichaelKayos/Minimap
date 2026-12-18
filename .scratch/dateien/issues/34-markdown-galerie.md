---
stage: verify
---

# 34: Referenzdokumente für die Vorschau

**What to build:** Eine Galerie unter fixtures/markdown/ macht Änderungen an typischen Projektdateien vergleichbar.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

M1 · Reader · [Spezifikation, Q91, Q92, Q100](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Alle in Q91 genannten Fälle sind lokal reproduzierbar. Große Inhalte lassen sich deterministisch erzeugen.
- [x] Ein Test lädt die Galerie ohne Netz und prüft gültige sowie absichtlich fehlerhafte Fälle getrennt.

## Comments

- c190c9ef gebaut in Welle 1, Prüfung am Ende.
- 13. Dezember 2026 · Galerie und Fehlerfälle offline in markdown-gallery.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

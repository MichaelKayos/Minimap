---
stage: verify
---

# 75: Externe Änderungen im Reader verfolgen

**What to build:** Die Vorschau folgt externen Änderungen und markiert betroffene Abschnitte.

**Type:** task

**Blocked by:** 35, 69

**Status:** ready-for-agent

M5 · Dokumentänderungen · [Spezifikation, Q42](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Ohne eigenen Entwurf aktualisieren, Lesestelle stabilisieren, Änderungen zählen und anspringbar machen.
- [x] Schreibserie, umbenannte und gelöschte Dateien prüfen. Lokale Eingaben bleiben erhalten und die Automatik pausiert im Konflikt.

## Comments

- acc03fc53 gebaut in Welle 8, Prüfung am Ende.
- 51 gezielte Tests bestanden. Bei mehreren Änderungen bleibt die erste sichtbare erhaltene Textstelle der Bezug für die Position.
- Im npm run check auf 98800e622 war FilePreview.external.test.ts:35 mit TypeError reading element rot. 06ba3ccc6 wartet auf die Darstellung. Beim späteren Gesamtlauf überschritt die zweite Prüfung 5000 ms, nach 70fa47638 bestanden alle 18 Fälle beider betroffener Dateien mit den ursprünglichen Zeitlimits.
- 13. Dezember 2026 · Externe Änderungen in FilePreview.external.test.ts und preview-watch.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

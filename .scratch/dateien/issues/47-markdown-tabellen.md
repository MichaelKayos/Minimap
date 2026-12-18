---
stage: verify
---

# 47: Breite Tabellen sortieren und exportieren

**What to build:** Tabellen erhalten einen festen Kopf, lokale Sortierung und Kopieraktionen.

**Type:** task

**Blocked by:** 45

**Status:** ready-for-agent

M2 · Markdown-Elemente · [Spezifikation, Q15, Q74](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Großansicht, horizontale Hinweise, Zellkopie und Markdown-, CSV- und TSV-Ausgabe sind erreichbar. Reihenfolge ist rücksetzbar.
- [x] Trennzeichen, Anführungszeichen und leere Zellen testen. Sortieren lässt die Quelldatei unverändert.

## Comments

- c478f1f03 gebaut in Welle 8, Prüfung am Ende.
- 11 gezielte Integrationstests sowie Chromium und WebKit bestanden. Export verwendet die sichtbare Reihenfolge, die Datei bleibt unverändert.
- Die anschließende Qualitätsmessung am 13. Dezember meldete 16 Funktionen über der Schwelle, darunter table-navigation.ts navigate und click. 8f2a928b3, 25f4e0699 und c9fc6fd2d ergänzen Tests und teilen die Web-Prüfungen auf. Der Tabellenexport lässt die Bedienung externer Bilder weg und übernimmt Alternativtext. Im letzten Lauf blieben null Befunde.
- 13. Dezember 2026 · Sortierung, Kopie, Export und Tastatur in table-export.test.ts und markdown-table.web.mjs geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.

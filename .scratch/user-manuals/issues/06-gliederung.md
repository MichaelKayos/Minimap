---
stage: build
---

# 06: Rechts im Artikel navigieren

**What to build:** Ein automatisch erzeugtes Inhaltsverzeichnis führt durch den geöffneten Artikel und folgt der Leseposition.

**Type:** task

**Blocked by:** 05

**Status:** ready-for-agent

## Ausgangslage

Die vorhandenen Bausteine `preview/document-outline.ts` und `components/preview/OutlineList.vue` auf Wiederverwendung prüfen.

[Feature-Spezifikation](../spec.md) · [Abgenommener Clickdummy](../prototype/handbuch/README.md)

## Abnahmekriterien

- [ ] Die Gliederung übernimmt Überschriften in Dokumentreihenfolge, rückt Unterebenen ein und lässt die erste H1 aus. Gleichlautende Überschriften haben getrennte Sprungziele.
- [ ] Ein Klick oder Tastendruck bringt den Abschnitt an den oberen Leserand. Beim Scrollen bleibt die Gliederung sichtbar und markiert den zuletzt oben angekommenen Abschnitt, am Ende auch einen kurzen letzten Abschnitt.
- [ ] Artikel- und Sprachwechsel ersetzen die Gliederung vollständig. Auf der Startseite und ohne Abschnittsüberschriften entfällt sie.
- [ ] Wie im Entwurf steht die Gliederung bei 1280 px rechts. Bei weniger als 786 px im Lesebereich ist sie über das Listensymbol erreichbar und schließt nach Auswahl. Tests prüfen Sprünge, Größenwechsel und aktive Markierung.

## Comments

- 81f0fca53, gebaut in Welle 5, Prüfung am Ende.
- 18.12.2026 · Im echten Fenster wurden die Sprünge über die Gliederung und ihre kompakte Darstellung geprüft. [PR-Prüfungen auf 03a1e2a73](https://github.com/MichaelKayos/Minimap/actions/runs/50227744405) bestanden. Für die Prüfspalte fehlt ein erfolgreicher lokaler Lauf von `npm run check`. [Fehlerausgabe des lokalen Laufs](01-manifest.md#gemeinsames-prüfprotokoll-für-01-bis-10).

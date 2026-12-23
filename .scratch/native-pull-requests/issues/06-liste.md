---
stage: build
---

# 06: PR-Übersicht im Projekt und im Arbeitsstand

**What to build:** Eine gemeinsame Liste projektweit und auf einen Arbeitsstand gefiltert anbieten.

**Type:** task

**Blocked by:** 01, 04

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Ribbon, sortierbare Liste, Board mit fünf Stufen und sieben Schnellfilter verwenden denselben Bestand. Favoriten sind sortierbar. Weiterarbeiten fokussiert den passenden Composer.
- [x] Die ungefilterte Übersicht umfasst lokale und bei verbundenem GitHub auch entfernte PRs aller Zustände. Ein verknüpfter PR erscheint genau einmal.
- [x] Favoriten lassen sich in Liste und Arbeitsstand setzen und entfernen. Das Sidepanel öffnet direkt das Detail. Die persönliche Auswahl übersteht Neustart und Merge.
- [ ] Zwei Arbeitsstände mit mehreren PRs zeigen korrekte offene und blockierte Anzahlen. Lokale und nicht zugeordnete PRs bleiben auffindbar.
- [x] Suche, Arbeitsstand, Stufe, Verantwortung, Blockierung und abgeschlossene PRs sind kombinierbar. Leerstand und keine Treffer sind unterscheidbar.
- [ ] Der Arbeitsstand öffnet das Vorhaben, der Titel die Detailseite. Rückkehr erhält Filter, Auswahl und Scrollposition.
- [x] Q113 · Die PR-Liste zeigt für offene lokale und GitHub-PRs einen eindeutigen Stack-Rank ab 1. Ziehen am Griff mit Einfügemarke, Rangmenü und Alt + Pfeiltasten ändern die Reihenfolge. Abbruch lässt sie unverändert.
- [x] Im Filter mit den Rängen 1 und 4 bleiben 2 und 3 beim Tausch unverändert. Im Board ist eine Rangänderung auf die eigene Stufe beschränkt. Favoriten, Branches, Blocker und laufende Aufträge bleiben unverändert.
- [x] Neue PRs stehen am Ende. Veröffentlichung, Abgleich und Neustart erhalten den Rang. Nach Abschluss ist der PR ohne Rang lesbar und die offenen Ränge sind lückenlos.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).

2026-12-21 · [Interview](../specs/entscheidungen.md), Fragen 25–34.

2026-12-21 · Welle 2 · 9f83f23f0 · Rangfolge, Filter, Board und unabhängig sortierbare Favoriten. Electron mit Testprofil hat Drag-and-drop und Persistenz über einen Neustart geprüft. Den Wechsel aus der Favoritenliste in den Arbeitsstand von Hand prüfen. [Prüfstand von PR 112](../specs/pruefung.md).

2026-12-21 · [CI für dea6cdda7](https://github.com/MichaelKayos/Minimap/actions/runs/50825007350) grün, einschließlich Tests, Abdeckung, Qualitätsprüfung, Build und Linux-E2E. Lokal unter Windows meldete `npm run check` bei `vue-tsc` den Fehler `RangeError: Maximum call stack size exceeded` (Exit-Code 1). Die vollständige Typprüfung mit `--noEmit --incremental false -p tsconfig.web.json` bestand. Für die neue Navigation über den Arbeitsstand, den Composer-Fokus und die Zähler steht die abschließende Bedienprüfung aus.

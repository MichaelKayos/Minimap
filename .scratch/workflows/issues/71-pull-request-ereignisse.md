---
stage: verify
---
# 71: Pull Requests im Ereigniskatalog

**What to build:** Label gesetzt, angelegt, bereit für Review, Prüfungen beendet, Review abgegeben und gemergt sind Ereignisse des Katalogs. Minimap liest GitHub dafür regelmäßig, solange ein Autopilot sie braucht.

**Type:** task

**Blocked by:** 70

**Status:** ready-for-agent

Plan: [Autopiloten](../specs/autopiloten.md)

## Abnahmekriterien

- [x] Jedes Ereignis steht mit Schema, Satz und Beispiel im Katalog und in `docs/ereignisse.md`.
  - Prüfung: standard · Katalogtest · manual
- [x] Das erste Lesen meldet nichts; eine Änderung meldet genau ein Ereignis, auch wenn die App dazwischen zu war.
  - Prüfung: standard · Unit-Test mit gestelltem GitHub · manual
- [x] Ohne eingeschalteten Autopiloten auf Pull Requests fragt Minimap GitHub nicht von selbst.
  - Prüfung: standard · Unit-Test · manual
- [x] Ein Pull Request aus einem Fork löst keinen Lauf aus.
  - Prüfung: review · Unit-Test · manual
- [x] Offline, abgemeldet und Anfragegrenze sind als Wort sichtbar und verlieren kein Ereignis.
  - Prüfung: standard · Unit-Test · manual
- [x] Ein ADR hält das regelmäßige Lesen fest, `PRODUCT.md` nennt es.
  - Prüfung: standard · Dateien · manual

## Comments

23.12.2026 · Aus dem Wunsch nach mehreren Autopiloten je Projekt.

23.12.2026 · Gebaut in Welle 1 (15b0a5837 bis f6e288d66), Prüfung am Ende. Offline, abgemeldet und Anfragegrenze liegen als Gründe vor (`PR_WATCH_REASONS`); das Wort dazu zeigt erst 76.

25.12.2026 · Fertig zur Prüfung. Das Wort für die Anfragegrenze hat jetzt einen Test. „Genau ein Ereignis“ gilt je Änderung: Ein neuer Pull Request ohne Entwurfsstatus meldet mehrere. Was zwischen zwei Lesungen kommt und wieder geht, meldet nichts; endet die App genau zwischen Speichern und Melden, kann eines fehlen. Echt gelaufen: Lesen, Label und Merge an den Pull Requests 349, 376 und 377. Geprüft mit `Entwurf grün` auf `82910aa67` und einer Durchsicht aller Kriterien gegen die Tests; für den Merge zählt `CI grün` auf dem letzten Commit.

25.12.2026 · Stand nach dem Merge von `main` und dem Polierdurchgang, Commit `8f30559c2`: `check:push -- --voll` bestanden; `check:fast -- bd8fa8bdc` bestanden (35 733 Tests, 111 übersprungen); `quality:change` ohne neuen Befund (CRAP geschätzt, die CI misst). Die E2E-Suite läuft in der CI des Pull Requests, lokal auf diesem Stand nicht.

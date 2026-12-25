---
stage: verify
---

# 06: Whiteboards der Seiten speichern und alle wieder laden

**What to build:** Das Whiteboard einer Seite lässt sich speichern und erscheint dort wieder; „Whiteboard öffnen“ lädt jedes gespeicherte.

**Type:** task

**Blocked by:** 05

**Status:** ready-for-agent

Plan: [Präsentations-Whiteboard](../specs/praesentation.md) · Entscheidungen 3, 4, 9

**Anforderungen:** A8, A9

## Abnahmekriterien

- [x] „Speichern“ legt das Whiteboard einer Seite unter deren Namen ab; heißt schon eine andere Datei so, zählt der Name weiter.
  - Prüfung: critical · Keine fremde Datei überschrieben · manual
  - Beleg: test · `tests/unit/main/whiteboards/whiteboard-files.test.ts` „heißen wie ihre Seite; ist der Name vergeben, zählt er weiter“ bestanden · 78d65901f
- [x] Nach einem Neustart erscheint es beim Einschalten auf derselben Seite, mit Strichen, Pfeilen und Notizen.
  - Prüfung: standard · Gleicher Inhalt nach Neustart · manual
  - Beleg: test · `tests/e2e/jobs/12-nichts-verlieren/whiteboard-ueber-neustart.e2e.mjs` bestanden · 78d65901f
- [x] „Whiteboard öffnen“ listet alle gespeicherten mit Suche; das einer Seite führt auf sie, ein leeres öffnet die leere Fläche.
  - Prüfung: standard · Auch mit 40 Dateien bedienbar · manual
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardHost.oeffnen.test.ts` bestanden · 78d65901f
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardHost.anordnung.test.ts` bestanden · 78d65901f
  - Beleg: test · `tests/e2e/jobs/12-nichts-verlieren/whiteboard-ueber-neustart.e2e.mjs` bestanden · 78d65901f
- [x] Gibt es die Seite nicht mehr, öffnet sich ihr Whiteboard auf leerer Fläche.
  - Prüfung: standard · Inhalt sichtbar, kein Fehler · manual
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardHost.oeffnen.test.ts` „ein leeres und eines, dessen Seite es nicht mehr gibt …“ bestanden · 78d65901f
- [x] Eine unlesbare oder fremde Datei stört die Liste nicht.
  - Prüfung: standard · Übrige Dateien bleiben ladbar · manual
  - Beleg: test · `tests/unit/main/whiteboards/whiteboard-files.test.ts` „Unlesbares und Fremdes steht mit seinem Grund neben den übrigen“ bestanden · 78d65901f

## Hinweise

- Vorlage: [Clickdummy](../prototype/praesentation/README.md)
- Seitenschlüssel wie in `seite.ts` des Clickdummys, in `metadata.minimap.page`. Er muss Neustarts überstehen.

## Comments

- 2026-12-23: gebaut in Welle 3 (cbfee1d2e, a406f1a5c), Prüfung am Ende.
- 2026-12-24: geprüft auf 78d65901f: [CI grün](https://github.com/MichaelKayos/Minimap/actions/runs/51439384136), `check:push` und `quality:change` ohne neuen Befund. Drei Reviews, Befunde behoben. Nicht geprüft: macOS, Vorleser.
- Ohne Wiedererkennen nach einem Neustart: Terminals, leere Workspaces, startende Sessions und Worktrees außerhalb des Ordners. Ihr Whiteboard öffnet sich auf leerer Fläche.
- Die Datei nennt keinen absoluten Pfad. Titel der Seite und ID einer Session stehen darin.
- Eine unlesbare Datei der Seite hält deren Speichern auf und nennt den Grund.
- 2026-12-24: `main` gemergt in 930baf33b, [CI grün](https://github.com/MichaelKayos/Minimap/actions/runs/51524321925) im zweiten Anlauf: `jobs/07-backlog-steuern/ticket-anlegen.e2e.mjs` scheiterte einmal, einzeln wiederholt und lokal 12-mal grün, Ursache offen. `check:fast -- origin/main`: 22.916 bestanden, `plugin-area.test.ts` scheitert lokal bei 100 % CPU am Zeitlimit des `beforeEach` (erstes Laden 66 s, erlaubt 10 s), auch einzeln; mit längerem Limit 3 von 3 grün, in der CI grün.

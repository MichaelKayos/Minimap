---
stage: verify
---

# 05: Leeres Whiteboard anlegen und speichern

**What to build:** „Neues Whiteboard“ in der Titelzeile öffnet eine leere Fläche über die ganze App, die sich als `.canvas` speichern lässt.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Plan: [Präsentations-Whiteboard](../specs/praesentation.md) · Entscheidungen 3, 6, 9

**Anforderungen:** A6, A7

## Abnahmekriterien

- [x] Der Knopf öffnet eine leere Fläche unter der Titelzeile mit denselben Werkzeugen; ohne geöffneten Ordner fehlt er.
  - Prüfung: standard · Fläche füllt das Fenster · manual
  - Beleg: test · `tests/unit/renderer/src/App.whiteboard.test.ts` „der Umschalter steht links neben der Lupe …“ bestanden · 78d65901f
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardHost.speichern.test.ts` „ist deckend …“ bestanden · 78d65901f
- [x] Beim ersten Speichern fragt ein Dialog nach dem Namen, danach schreibt Strg+S (Cmd+S) in dieselbe Datei unter `Whiteboards/`.
  - Prüfung: standard · Datei liegt im Ordner, auch wenn der Ordner vorher fehlte · manual
  - Beleg: test · `tests/e2e/jobs/12-nichts-verlieren/whiteboard-schliessen.e2e.mjs` bestanden · 78d65901f
  - Beleg: test · `tests/unit/main/whiteboards/whiteboard-files.test.ts` „legt den fehlenden Ordner an …“ bestanden · 78d65901f
- [x] Ein vorhandener Name überschreibt keine Datei.
  - Prüfung: critical · Vorhandene Datei unverändert, Meldung im Dialog · manual
  - Beleg: test · `tests/unit/main/whiteboards/whiteboard-files.test.ts` „ein vorhandener Name bleibt unberührt“ bestanden · 78d65901f
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardHost.speichern.test.ts` „ein vorhandener Name: Der Dialog bleibt und sagt es“ bestanden · 78d65901f
- [x] Scheitert das Speichern oder wurde die Datei von außen geändert, bleibt die Zeichnung offen und der Grund steht da.
  - Prüfung: critical · Nichts geht verloren · manual
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardHost.speichern.test.ts` bestanden · 78d65901f
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardHost.verlust.test.ts` bestanden · 78d65901f
  - Beleg: test · `tests/unit/main/whiteboards/whiteboard-files.test.ts` „ein gescheitertes Schreiben nennt den Grund“ bestanden · 78d65901f
- [x] Schließen mit ungespeicherter Zeichnung fragt nach: Speichern, Verwerfen, Abbrechen. Das gilt auch beim Schließen des Fensters.
  - Prüfung: critical · Abbrechen behält alles · manual
  - Beleg: test · `tests/e2e/jobs/12-nichts-verlieren/whiteboard-schliessen.e2e.mjs` bestanden · 78d65901f
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardHost.speichern.test.ts` „auch das Fenster fragt“ bestanden · 78d65901f
- [x] Die Datei öffnet sich in der Canvas-Ansicht mit ihren Notizen, und Speichern dort behält die Striche.
  - Prüfung: standard · `metadata.minimap.strokes` unverändert · manual
  - Beleg: test · `tests/unit/shared/canvas/whiteboard-file.test.ts` bestanden · 78d65901f
  - Beleg: manuell · `npm run live` unter Windows: Datei in der Canvas-Ansicht geöffnet, Notiz zu sehen, Textknoten ergänzt; danach zwei Knoten, `metadata.minimap.strokes` unverändert

## Hinweise

- Vorlage: [Clickdummy](../prototype/praesentation/README.md)
- Format aus PR #79, Pfeile mit `tool: "arrow"`; gelesen wird mit Valibot.

## Comments

- 2026-12-23: gebaut in Welle 2 (0384a36c3, 31c15be6f, a406f1a5c, 41980097e, ac9bd440e), Prüfung am Ende.
- 2026-12-24: geprüft auf 78d65901f: [CI grün](https://github.com/MichaelKayos/Minimap/actions/runs/51439384136), `check:push` und `quality:change` ohne neuen Befund. Drei Reviews, Befunde behoben. Nicht geprüft: macOS, Vorleser.
- Grenzen je Whiteboard: 5.000 Striche, 1.000 Notizen, 10.000 Zeichen je Notiz.
- 2026-12-24: `main` gemergt in 930baf33b, [CI grün](https://github.com/MichaelKayos/Minimap/actions/runs/51524321925) im zweiten Anlauf: `jobs/07-backlog-steuern/ticket-anlegen.e2e.mjs` scheiterte einmal, einzeln wiederholt und lokal 12-mal grün, Ursache offen. `check:fast -- origin/main`: 22.916 bestanden, `plugin-area.test.ts` scheitert lokal bei 100 % CPU am Zeitlimit des `beforeEach` (erstes Laden 66 s, erlaubt 10 s), auch einzeln; mit längerem Limit 3 von 3 grün, in der CI grün.

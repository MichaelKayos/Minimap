---
stage: verify
---

# 04: Laserpointer

**What to build:** Der Laserpointer zeigt auf Stellen, ohne etwas zu hinterlassen; über der App bleibt die App dabei bedienbar.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

Plan: [Präsentations-Whiteboard](../specs/praesentation.md) · Entscheidungen 5, 9

**Anforderungen:** A2, A10

## Abnahmekriterien

- [x] Der Punkt folgt der Maus mit einer Spur, die nach kurzer Zeit verschwindet; bei reduzierter Bewegung ohne Spur.
  - Prüfung: standard · Nach einer Sekunde ist nichts mehr da · manual
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardLaser.test.ts` bestanden · 78d65901f
  - Beleg: test · `tests/unit/renderer/src/whiteboard/trail.node.test.ts` bestanden · 78d65901f
- [x] Über der App gehen Klicks, Doppelklicks, Scrollen und Tasten an die App; Tasten des Whiteboards gelten nur mit dem Fokus darin.
  - Prüfung: standard · Seite wechseln und in ein Terminal tippen, ohne das Werkzeug zu wechseln · manual
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardSurface.laser.test.ts` bestanden · 78d65901f
  - Beleg: test · `tests/e2e/jobs/03-mit-einer-session-arbeiten/auf-der-app-zeichnen.e2e.mjs` bestanden · 78d65901f
- [x] Wechselt man dabei die Seite, wechselt die Zeichnung mit.
  - Prüfung: standard · Zeichnung der neuen Seite · manual
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardSurface.laser.test.ts` „wechselt die Seite, wechselt die Zeichnung mit“ bestanden · 78d65901f
- [x] Über dem eingebauten Browser sind Punkt und Zeichnung zu sehen.
  - Prüfung: standard · Live-Prüfung in Electron mit offener Gastseite; die Seite steht als Bild · manual
  - Beleg: test · `tests/unit/renderer/src/components/browser/GuestSurface.test.ts` bestanden · 78d65901f
  - Beleg: manuell · `npm run live` unter Windows: Eine Studio-Seite steht als Bild unter dem Whiteboard, Zeichnung und Punkt sind darüber zu sehen

## Hinweise

- Vorlage: [Clickdummy](../prototype/praesentation/README.md)
- Berührt `browser/covering.ts` und `use-guest-freeze.ts`, siehe „Technik“ im Plan.
- Der Browser-Fall ist im Clickdummy nicht zu sehen; zuerst mit `npm run live` prüfen.

## Comments

- 2026-12-23: gebaut in Welle 1 (ef2980c14), Prüfung am Ende.
- Live geprüft: Der eingebaute Browser steht unter dem Whiteboard als Bild, Punkt und Zeichnung sind zu sehen.
- Grenze: `InteractionFrame.vue` zeigt ebenfalls eine native View, friert aber nicht ein; dort liegt das Whiteboard darunter (aus dem Code gelesen). Behoben in 25e66e039: Die Seite ist ausgeblendet.
- 2026-12-24: geprüft auf 78d65901f: [CI grün](https://github.com/MichaelKayos/Minimap/actions/runs/51439384136), `check:push` und `quality:change` ohne neuen Befund. Drei Reviews, Befunde behoben. Nicht geprüft: macOS, Vorleser.
- Über eingebetteten Seiten (iframe, etwa HTML-Vorschau) steht kein Punkt.
- Alle Tabs des eingebauten Browsers im Studio teilen sich eine Zeichnung.
- Bei einer frisch geladenen Studio-Seite kann die echte Seite kurz über dem Whiteboard aufblitzen, bis ihr Bild steht.
- 2026-12-24: `main` gemergt in 930baf33b, [CI grün](https://github.com/MichaelKayos/Minimap/actions/runs/51524321925) im zweiten Anlauf: `jobs/07-backlog-steuern/ticket-anlegen.e2e.mjs` scheiterte einmal, einzeln wiederholt und lokal 12-mal grün, Ursache offen. `check:fast -- origin/main`: 22.916 bestanden, `plugin-area.test.ts` scheitert lokal bei 100 % CPU am Zeitlimit des `beforeEach` (erstes Laden 66 s, erlaubt 10 s), auch einzeln; mit längerem Limit 3 von 3 grün, in der CI grün.

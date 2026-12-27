---
stage: verify
---

# 02: Auf der App zeichnen

**What to build:** Ein Umschalter in der Titelzeile legt ein Whiteboard über die App; mit Stift und Pfeil zeichnet man darauf, jede Seite hat ihre eigene Zeichnung.

**Type:** task

**Status:** ready-for-agent

Plan: [Präsentations-Whiteboard](../specs/praesentation.md) · Entscheidungen 4, 7, 8, 9

**Anforderungen:** A1, A4, A5, A9

## Abnahmekriterien

- [x] Der Umschalter in der Titelzeile legt das Whiteboard über die gezeigte Ansicht und nimmt es wieder weg; Esc schließt es auch.
  - Prüfung: standard · Ansicht darunter unverändert, Fokus kehrt zurück · manual
  - Beleg: test · `tests/unit/renderer/src/App.whiteboard.test.ts` „legt das Whiteboard darüber …“ bestanden · 78d65901f
  - Beleg: test · `tests/e2e/jobs/03-mit-einer-session-arbeiten/auf-der-app-zeichnen.e2e.mjs` bestanden · 78d65901f
- [x] Stift und Pfeil zeichnen in vier Farben; „Rückgängig“ und „Alles löschen“ wirken.
  - Prüfung: standard · Striche und Pfeile stehen, wo gezogen wurde; ein Klick hinterlässt nichts · manual
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardSurface.test.ts` bestanden · 78d65901f
- [x] Solange Stift oder Pfeil gewählt ist, nimmt die App unter der Titelzeile keine Klicks und Tasten an.
  - Prüfung: standard · App ist `inert`, danach wieder bedienbar · manual
  - Beleg: test · `tests/unit/renderer/src/App.whiteboard.test.ts` „legt das Whiteboard darüber …“ bestanden · 78d65901f
  - Beleg: test · `tests/e2e/jobs/03-mit-einer-session-arbeiten/auf-der-app-zeichnen.e2e.mjs` bestanden · 78d65901f
  - Beleg: test · `tests/unit/renderer/src/components/interactions/InteractionFrame.whiteboard.test.ts` bestanden · 78d65901f
- [x] Jede Seite zeigt ihre eigene Zeichnung, auch nach Aus- und Einschalten und nach einem Seitenwechsel.
  - Prüfung: standard · Zwei Seiten, zwei Zeichnungen · manual
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardSurface.test.ts` „jede Seite zeigt ihre eigene Zeichnung“ bestanden · 78d65901f
- [x] Alle Knöpfe haben Namen für Vorleser, die Texte stehen deutsch und englisch im Katalog.
  - Prüfung: standard · Rollen und Namen im Komponententest · manual
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardSurface.test.ts` „Fläche, Leiste und alle Knöpfe haben Namen“ bestanden · 78d65901f

## Hinweise

- Vorlage: [Clickdummy](../prototype/praesentation/README.md)
- Berührt: `TitleBarShell.vue`, `AppIcon.vue`, `styles/tokens.css`, Katalog, `docs/architecture.md` für den Platz der neuen Dateien.
- `GLOSSARY.md`: „Whiteboard“ als eigener Begriff. Bisher steht das Wort dort unter „Canvas“ als zu vermeiden.

## Comments

- 2026-12-23: gebaut in Welle 1 (312e64ca4, 0d06add81), Prüfung am Ende.
- 2026-12-24: geprüft auf 78d65901f: [CI grün](https://github.com/MichaelKayos/Minimap/actions/runs/51439384136), `check:push` und `quality:change` ohne neuen Befund. Drei Reviews, Befunde behoben. Nicht geprüft: macOS, Vorleser.
- Seiten von Agenten (Entscheidungen, Interaktionen) sind ausgeblendet, solange das Whiteboard an ist; ihre Fläche bleibt leer. Nur im Komponententest und an der Aufnahme der App geprüft, nicht im Bild.
- 2026-12-24: `main` gemergt in 930baf33b, [CI grün](https://github.com/MichaelKayos/Minimap/actions/runs/51524321925) im zweiten Anlauf: `jobs/07-backlog-steuern/ticket-anlegen.e2e.mjs` scheiterte einmal, einzeln wiederholt und lokal 12-mal grün, Ursache offen. `check:fast -- origin/main`: 22.916 bestanden, `plugin-area.test.ts` scheitert lokal bei 100 % CPU am Zeitlimit des `beforeEach` (erstes Laden 66 s, erlaubt 10 s), auch einzeln; mit längerem Limit 3 von 3 grün, in der CI grün.

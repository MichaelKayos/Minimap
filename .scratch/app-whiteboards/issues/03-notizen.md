---
stage: verify
---

# 03: Notizen per Doppelklick

**What to build:** Ein Doppelklick auf das Whiteboard legt an dieser Stelle eine einfache Notiz an.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

Plan: [Präsentations-Whiteboard](../specs/praesentation.md) · Entscheidungen 9

**Anforderungen:** A3

## Abnahmekriterien

- [x] Mit Stift oder Pfeil legt ein Doppelklick eine Notiz an und setzt den Fokus hinein, ohne einen Strich zu hinterlassen.
  - Prüfung: standard · Eine Notiz an der Stelle, kein Strich · manual
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardSurface.notizen.test.ts` „ein Doppelklick legt sie an der Stelle an“ bestanden · 78d65901f
- [x] Eine Notiz lässt sich ändern, verschieben und löschen, auch mit der Tastatur ändern und löschen.
  - Prüfung: standard · Enter ändert, Entf löscht · manual
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardSurface.notizen.test.ts` „Enter ändert …, Ziehen verschiebt …“ bestanden · 78d65901f
- [x] Eine Notiz ohne Text bleibt nicht stehen.
  - Prüfung: standard · Leere Notiz verschwindet · manual
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardSurface.notizen.test.ts` „eine Notiz ohne Text bleibt nicht stehen“ bestanden · 78d65901f
- [x] „Rückgängig“ nimmt auch Änderungen an Notizen zurück.
  - Prüfung: standard · Vorherige Stelle und voriger Text · manual
  - Beleg: test · `tests/unit/renderer/src/components/whiteboard/WhiteboardSurface.notizen.test.ts` „Rückgängig nimmt Löschen, Verschieben, Ändern und Anlegen zurück“ bestanden · 78d65901f

## Hinweise

- Vorlage: [Clickdummy](../prototype/praesentation/README.md)
- Teilt mit 04 die Zeichenfläche: nicht gleichzeitig bauen.

## Comments

- 2026-12-23: gebaut in Welle 1 (453e3c0c0), Prüfung am Ende.
- 2026-12-24: geprüft auf 78d65901f: [CI grün](https://github.com/MichaelKayos/Minimap/actions/runs/51439384136), `check:push` und `quality:change` ohne neuen Befund. Drei Reviews, Befunde behoben. Nicht geprüft: macOS, Vorleser.
- Über die Kriterien hinaus: `N` legt eine Notiz in der Mitte an, Pfeiltasten verschieben sie.
- 2026-12-24: `main` gemergt in 930baf33b, [CI grün](https://github.com/MichaelKayos/Minimap/actions/runs/51524321925) im zweiten Anlauf: `jobs/07-backlog-steuern/ticket-anlegen.e2e.mjs` scheiterte einmal, einzeln wiederholt und lokal 12-mal grün, Ursache offen. `check:fast -- origin/main`: 22.916 bestanden, `plugin-area.test.ts` scheitert lokal bei 100 % CPU am Zeitlimit des `beforeEach` (erstes Laden 66 s, erlaubt 10 s), auch einzeln; mit längerem Limit 3 von 3 grün, in der CI grün.

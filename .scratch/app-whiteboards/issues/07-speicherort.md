---
stage: verify
---

# 07: Speicherort einstellen

**What to build:** Unter Einstellungen › Ordner steht, in welchem Ordner die Whiteboards liegen.

**Type:** task

**Blocked by:** 06

**Status:** ready-for-agent

Plan: [Präsentations-Whiteboard](../specs/praesentation.md) · Entscheidungen 6, 9

**Anforderungen:** A11

## Abnahmekriterien

- [x] Das Feld „Whiteboards“ steht unter Einstellungen › Ordner und wird wie die übrigen nach dem Diff in `ENVIRONMENT.md` geschrieben.
  - Prüfung: standard · Feld `whiteboards`, übriger Inhalt der Datei unverändert · manual
  - Beleg: test · `tests/unit/renderer/src/components/environment-file/SettingsEnvironmentFile.test.ts` bestanden · 78d65901f
  - Beleg: test · `tests/unit/shared/environment-file/environment-file.test.ts` bestanden · 78d65901f
- [x] Speichern und Öffnen nutzen den eingestellten Ordner; ohne Angabe oder ohne `ENVIRONMENT.md` gilt `Whiteboards/`.
  - Prüfung: standard · Datei liegt am neuen Ort · manual
  - Beleg: test · `tests/unit/main/whiteboards/whiteboard-files.test.ts` „steht in ENVIRONMENT.md und gilt beim nächsten Speichern und Auflisten …“ bestanden · 78d65901f
  - Beleg: test · `tests/unit/main/whiteboards/whiteboard-files.test.ts` „ohne Datei, ohne Feld oder mit einem ungültigen gilt „Whiteboards““ bestanden · 78d65901f
- [x] Ein Pfad außerhalb des geöffneten Ordners gilt als ungültig.
  - Prüfung: critical · Kein Schreiben nach außen · manual
  - Beleg: test · `tests/unit/shared/environment-file/environment-file.test.ts` „der Speicherort der Whiteboards bleibt im Ordner …“ bestanden · 78d65901f
  - Beleg: test · `tests/unit/main/whiteboards/whiteboard-files.test.ts` „kein Name und kein Pfad führt aus dem Speicherort oder der Umgebung“ bestanden · 78d65901f
- [x] Ein neuer Ort verschiebt und löscht keine vorhandenen Dateien.
  - Prüfung: critical · Alte Dateien liegen unverändert da · manual
  - Beleg: test · `tests/unit/main/whiteboards/whiteboard-files.test.ts` „… ein neuer verschiebt und löscht nichts“ bestanden · 78d65901f

## Hinweise

- Vorlage: [Clickdummy](../prototype/praesentation/README.md)
- Berührt `src/shared/environment-file/`, `contract/environment-file.ts`, `EnvironmentFileFields.vue`, ADR 0038.

## Comments

- 2026-12-23: gebaut in Welle 4 (dfc2903bc, ac9bd440e), Prüfung am Ende.
- 2026-12-24: geprüft auf 78d65901f: [CI grün](https://github.com/MichaelKayos/Minimap/actions/runs/51439384136), `check:push` und `quality:change` ohne neuen Befund. Drei Reviews, Befunde behoben. Nicht geprüft: macOS, Vorleser.
- Der Standard `Whiteboards` steht als Platzhalter im Feld, nicht als Wert wie im Clickdummy.
- Nach einem Wechsel legt das nächste Speichern einer Seite eine neue Datei am neuen Ort an.
- 2026-12-24: `main` gemergt in 930baf33b, [CI grün](https://github.com/MichaelKayos/Minimap/actions/runs/51524321925) im zweiten Anlauf: `jobs/07-backlog-steuern/ticket-anlegen.e2e.mjs` scheiterte einmal, einzeln wiederholt und lokal 12-mal grün, Ursache offen. `check:fast -- origin/main`: 22.916 bestanden, `plugin-area.test.ts` scheitert lokal bei 100 % CPU am Zeitlimit des `beforeEach` (erstes Laden 66 s, erlaubt 10 s), auch einzeln; mit längerem Limit 3 von 3 grün, in der CI grün.

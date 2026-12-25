---
stage: verify
---

# 103: Suite für Plattform-Eigenes

**What to build:** Tests, deren Ergebnis vom Betriebssystem abhängt, laufen als eigene Suite unter Windows und macOS, ohne die übrigen Unit-Tests.

**Type:** task

**Status:** ready-for-agent

Plan: [Teststufen](../specs/teststufen.md) · Entscheidungen 1, 2

**Anforderungen:** A4

Endung `*.platform.test.ts`, eigenes Projekt in `vitest.config.ts`. Kandidaten: 20 Stellen mit `skipIf` oder `runIf` und die Nutzer von `tests/support/skip.ts`, dazu die Konformitätssuiten für Dateien und Beobachter sowie Tests mit echtem Pfad, Recht, Prozess oder Shell. Tests, die eine Plattform nur als Fake wählen, gehören nicht dazu.

## Abnahmekriterien

- [x] `npx vitest run --project platform` fährt nur diese Suite
  - Prüfung: standard · Lauf unter Windows und macOS · manual
  - Beleg: ci · Lauf 51435464039, „Plattform (macos)“ und „Plattform (windows)“ grün · 0e1833020
- [x] Ein Test, der nach dem echten Betriebssystem überspringt und die Endung nicht hat, macht den Lint-Test rot
  - Prüfung: standard · Test unter `tests/lint/`, rot und grün · manual
- [x] Unter Linux läuft jeder Test der Suite weiter genau einmal
  - Prüfung: standard · Zahl der Tests vorher und nachher gleich · manual
- [x] Die Windows-Fehler der letzten Nachtläufe in „Plattform-Tests“ sind durchgesehen: gehört der Fall in die Suite oder nicht
  - Prüfung: review · Liste unter Comments · manual
- [x] Der Skill `testing` und `docs/architecture.md` sagen, wann ein Test hineingehört
  - Prüfung: review · Regel mit Beispiel · manual

## Comments

- 2026-12-23, gebaut: 68 Dateien heißen jetzt `*.platform.test.ts`. 46 meldete die neue Regel, 22 kamen von Hand dazu (Konformität von Dateien und Beobachtern gegen echte Ordner, Sperren, Shell der Vorbereitung, Sandboxes und Git mit echtem `git`). Das Projekt `platform` gibt es nur mit `--project platform`, damit keine Datei in `npm test` zweimal läuft.
- 2026-12-23, Zuschnitt: Eine Datei zählt ganz, auch wenn nur ein Teil ihrer Tests vom System abhängt. Aufteilen hätte gemeinsame Aufbauten verdoppelt.
- 2026-12-23, Windows: `npx vitest run --project platform`: 68 Dateien, 900 Tests grün, 64 übersprungen, 83 s auf dem Entwicklungsrechner. Der Lauf unter macOS steht aus; die CI fährt die Suite dort erst mit Ticket 104 oder 105 allein.
- 2026-12-23, Regel rot und grün: `private-file` ohne die Endung meldet sie mit Zeile 31 und 45, mit Endung ist sie grün.
- 2026-12-23, Zahl der Dateien: `vitest list --filesOnly` nennt vorher und nachher dieselben 3268 Dateien, jede im selben Projekt. Die Zahl der Tests unter Linux bestätigt der CI-Lauf.
- 2026-12-23, Windows-Fehler: In den letzten 40 geplanten Läufen von „Prüfungen“ scheiterte ein Plattform-Job einmal (22.12., Job 157437525816), an `FilePreview.prompt.test.ts`. Der Fall gehört nicht in die Suite: Er wartete nicht auf die Prüfsumme des Dokuments, wie in Ticket 97. Mit verzögerter Prüfsumme nachgestellt (gleiche Meldung) und behoben.
- 2026-12-23, Zahl der Tests unter Linux: Lauf 51387347719 mit 32.384 Tests in 3269 Dateien, `main` (Lauf 51381876007) mit 32.367 in 3267, übersprungen jeweils 45. Die Differenz von 17 sind die zwei neuen Testdateien (12 und 5 Tests). `CI grün` bestanden.

**2026-12-23.** Ins Nachprüfen: Der Lauf unter macOS ist belegt.

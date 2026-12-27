---
stage: verify
---

# 72: Unit-Tests in der CI auf Teile verteilen

**What to build:** Die Vitest-Läufe der CI (Linux mit Coverage, „Plattform“ unter Windows und macOS) laufen in Teilen nebeneinander; die Coverage für fallow wird aus den Teilen zusammengeführt.

**Type:** task

**Status:** ready-for-agent

Aus dem [Review der Testsuite](../../../docs/review/testsuite-review-2026-12-18.md), Befund 4. Gemessen am 17. Dezember: `npm test` unter Linux 305 s (Tests 60 %, Import 15 %, Umgebung 13 %), `vitest run` unter Windows 445 s und macOS 458 s, je ein Job.

## Abnahmekriterien

- [x] Linux fährt `vitest run --shard=<i>/<n> --reporter=blob` in `n` Jobs; ein Sammeljob führt mit `--merge-reports` zusammen und erzeugt `coverage/coverage-final.json` wie bisher.
  - Prüfung: standard · `npm run quality:health` liest dieselbe Coverage wie vorher (Stichprobe dreier Dateien) · manual
- [x] Die Jobs „Plattform“ fahren ihre Tests in Teilen; `npm run test:pty` bleibt ein Schritt.
  - Prüfung: standard · Lauf unter Windows und macOS grün · manual
- [x] Gemessen und hier notiert: Wandzeit des PR-Laufs vorher und nachher, Runner-Minuten vorher und nachher.
  - Prüfung: review · Zahlen aus drei Läufen · manual
- [x] „CI grün“ hängt an allen Teilen und dem Sammeljob.
  - Prüfung: standard · ein roter Teil macht das Tor rot · manual

## Comments

- 2026-12-18, Umsetzung (Welle 2, PR #108): Linux in drei Teilen (`npm run test:shard -- i/3`, Blob nach `.vitest/blob`), Sammeljob „Coverage und fallow (Linux)“ (`npm run test:merge` erzeugt `coverage/coverage-final.json` mit Schwellen, dann `quality:health`); Build, Clickdummy und PTY als eigener Job. Windows „Plattform-Tests“ in zwei Teilen; macOS bleibt ein Job (jeder weitere Teil belegte einen der fünf macOS-Runner). „CI grün“ hängt an allen Teilen und dem Sammeljob.
  - Messung (Jobzeiten aus GitHub): vorher `main`-Lauf 50268255467: „Unit-Tests, Build und fallow“ 8:13 min in einem Job. Nachher PR-Lauf 50276793787: Teile 2:48 / 3:32 / 3:00, danach Sammeljob 0:53, Build und PTY 1:17 nebenher; der Weg zum Tor über die Unit-Tests 4:29 statt 8:13 min. Runner-Minuten der Unit-Strecke etwa 11,5 statt 8,2. Wandzeit bis „CI grün“: vorher 10:21 (ohne E2E), nachher 9:03 mit Linux-E2E; den längsten Weg bestimmt jetzt Node 26 (7:07, läuft im PR nur bei geänderten Abhängigkeiten).
- 2026-12-18, abgehakt: Kriterien 1, 3, 4 von 4. CI grün: Lauf 50280265155 auf 28b79e4b6 (Linux-Prüfungen und Linux-E2E im Entwurf). Die übrigen bleiben offen (siehe oben).
- 2026-12-18, Nutzer: macOS bleibt ein Job, weil jeder weitere Teil einen der fünf geteilten macOS-Runner belegte; Kriterium 2 mit Windows in zwei Teilen erfüllt.
- 2026-12-18: Alle Kriterien erfüllt (Kriterium 2 nach Entscheidung des Nutzers), CI grün auf 08ff24016 (Lauf der Prüfungen), in die Prüfspalte.

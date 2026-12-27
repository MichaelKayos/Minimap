# 70: Laufzeiten der E2E automatisch nachziehen

**What to build:** `tests/e2e/timings.json` bleibt aktuell, ohne dass jemand daran denkt: Der Nachtlauf schreibt die Zeiten je Spec-Datei fort, und eine Datei ohne Zeit bekommt einen Schätzwert statt null.

**Type:** task

**Status:** ready-for-agent

Aus dem [Review der Testsuite](../../../docs/review/testsuite-review-2026-12-18.md), Befund 3. Für 17 von 105 Dateien fehlt eine Zeit (alle neun von Job 17, dazu neue in 01, 07, 08, 12, 16); die drei Teile unter Linux brauchten 144, 164 und 223 s.

## Abnahmekriterien

- [x] Ein Skript bildet `timings.json` aus den `result.json` der Teile eines Laufs (Median über die letzten Läufe, soweit vorhanden).
  - Prüfung: standard · Unit-Test mit zwei Berichten · manual
- [ ] Der Nachtlauf auf `main` meldet die neuen Zeiten als GitHub-Issue (Label `e2e-zeiten`), wenn sich ein Teil um mehr als 10 % verschiebt; `npm run e2e:zeiten -- <lauf>` übernimmt sie (Entscheidung des Nutzers 2026-12-18: Issue statt Pull Request).
  - Prüfung: standard · Pull Request nach einem Nachtlauf · manual
- [x] Eine Datei ohne Zeit zählt bei der Aufteilung mit dem Median aller Dateien.
  - Prüfung: standard · Unit-Test der Aufteilung · manual
- [ ] Die drei Teile unter Linux liegen danach höchstens 20 % auseinander.
  - Prüfung: standard · Zeiten aus einem PR-Lauf · manual

## Comments

- 2026-12-18, Umsetzung (Welle 1, PR #108): `scripts/measure/e2e-timings.mjs` bildet `timings.json` aus den `result.json` der Teile (mehrere Ordner, `--fresh`); alle 105 Zeiten neu aus den CI-Läufen 50210325880 und 50227744405. Neuer Job „E2E-Zeiten nachziehen“ in `electron-e2e.yml` (nur Zeitplan) öffnet einen PR `bot/e2e-timings`, wenn sich ein Teil um mehr als 10 % verschiebt (`timingShift`, `SHIFT_LIMIT`). Dateien ohne Zeit zählen mit dem Median (`e2e-plan.test.ts`, `e2e-shard.test.ts`). Rechnerisch 159/162/157 s je Teil.
  - Offen: Kriterium 1 nimmt den Median aus alter Zeit und dem aktuellen Lauf, nicht über mehrere Läufe. Kriterium 2 braucht die Repo-Einstellung „Allow GitHub Actions to create and approve pull requests“; ein so geöffneter PR löst keine Prüfungen aus (Entscheidung des Nutzers offen). Kriterium 4: Im PR-Lauf 50276793787 brauchten die Teile 234/259/289 s Jobzeit (mit Aufbau, Trace und den neuen Journeys aus `main`), 23 % auseinander; nach dem nächsten Nachziehen der Zeiten neu messen.
- 2026-12-18, abgehakt: Kriterien 3 von 4. CI grün: Lauf 50280265155 auf 28b79e4b6 (Linux-Prüfungen und Linux-E2E im Entwurf). Die übrigen bleiben offen (siehe oben).
- 2026-12-18, Nutzer: Der Median aus alter Zeit und neuem Lauf genügt (glättet Ausreißer), Kriterium 1 erfüllt. Statt eines Bot-PRs legt der Nachtlauf ein Issue an, wie bei testarchitektur/66; ein lokaler Befehl übernimmt die Zeiten.
- 2026-12-18, Umbau nach der Entscheidung: Job „E2E-Zeiten nachziehen“ nur mit `issues: write`, Issue oder Kommentar über `scripts/nachtlauf/zeiten-melden.mjs`; `npm run e2e:zeiten -- <lauf-id> [<lauf-id> …]` lädt die Artefakte und schreibt `timings.json`, mehrere Läufe ergeben den Median über die Läufe (Commits 8a636e900, 56a96ca20; Probe gegen Lauf 50296411133: Teile 180/176/181 s, 3 % auseinander). Kriterium 2 ist erfüllt, sobald ein echter Nachtlauf mit mehr als 10 % Verschiebung ein Issue anlegt.

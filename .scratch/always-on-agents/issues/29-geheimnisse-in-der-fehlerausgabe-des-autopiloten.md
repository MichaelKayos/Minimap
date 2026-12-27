---
stage: verify
---

# 29: Geheimnisse in der Fehlerausgabe des Autopiloten

**What to build:** Die Ausgabe eines gescheiterten Starts geht ungeprüft in das Laufprotokoll `autopilot-runs.json` und in das Gedächtnis des Wächters `autopilot.json`, und die Oberfläche zeigt sie an. `keptOutput` (`src/shared/autopilot/unattended-start.ts:256-262`) kürzt nur auf 64 000 Zeichen. Der Weg führt über `start-ticket.ts:131,311,478` und `watcher.ts:342,348`, dann `startedRun` (`src/shared/autopilot/runs.ts:140-151`, `failureFacts`) nach `runs-store.ts:25-29`, und `storedFailureFacts` (`src/shared/autopilot/watch.ts:87-93`) nach `autopilot.json`. Enthält die Ausgabe ein Geheimnis (Token, Schlüssel, Kennwort), steht es im Klartext in beiden Dateien und im Dialog.

**Type:** bug

**Status:** ready-for-agent

[laufgrenzen/02](../../laufgrenzen/issues/02-umgebung-und-isolation.md) (Kriterium 4, Entscheidung des Nutzers vom 2026-12-19: maskieren, nicht verweigern) · [Ergebnis der Recherche](../../laufgrenzen/research/umgebung/ergebnis.md)

## Was passiert

Die Ausgabe eines gescheiterten Starts geht ungeprüft in das Laufprotokoll `autopilot-runs.json` und in das Gedächtnis des Wächters `autopilot.json`, und die Oberfläche zeigt sie an. `keptOutput` (`src/shared/autopilot/unattended-start.ts:256-262`) kürzt nur auf 64 000 Zeichen. Der Weg führt über `start-ticket.ts:131,311,478` und `watcher.ts:342,348`, dann `startedRun` (`src/shared/autopilot/runs.ts:140-151`, `failureFacts`) nach `runs-store.ts:25-29`, und `storedFailureFacts` (`src/shared/autopilot/watch.ts:87-93`) nach `autopilot.json`. Enthält die Ausgabe ein Geheimnis (Token, Schlüssel, Kennwort), steht es im Klartext in beiden Dateien und im Dialog.

## Was passieren sollte

Die Ausgabe wird vor dem Schreiben und vor der Anzeige maskiert, so wie Geheimnisse an anderen Stellen (Workflows prüfen mit `hasCredentials` und `secret-guard.ts`, `src/main/workflows/runs/storage.ts:18-31,54,70`). Der Nutzer hat am 2026-12-19 **Maskieren** gewählt, nicht Verweigern: Der Lauf wird weiter protokolliert, die Diagnose bleibt lesbar, nur der geheime Teil ist ersetzt.

## Abnahmekriterien

- [x] Ein Test stellt den Fehler nach: Eine Fehlerausgabe mit einem Geheimnis kommt unmaskiert in `autopilot-runs.json` und `autopilot.json` an. Der Test besteht nach der Behebung.
  - Prüfung: standard · Unit-Test zuerst rot, dann grün · manual
  - Beleg: test · `start-output-secrets.test.ts`, vorher rot, beide Dateien; CI grün, Lauf 51337730037 · 126997e51
- [x] Eine neue Funktion `maskCredentials` in `src/shared/util/credentials.ts` ersetzt, was das Muster von `hasCredentials` findet (Bearer/Basic, privater Schlüssel, Zugangsdaten in einer URL, `sk-…`, `gh?_…`), dazu den Wert von Zuweisungen, deren Name auf `KEY`, `TOKEN`, `SECRET` oder `PASSWORD` endet (`*KEY=`, `*TOKEN=`, `*SECRET=`, `*PASSWORD=`). Name und Rest der Zeile bleiben lesbar. `hasCredentials` und `maskCredentials` teilen sich das Muster.
  - Prüfung: standard · Unit-Test je Geheimnisform, auch Groß- und Kleinschreibung und Zuweisung ohne Leerzeichen · manual
  - Beleg: test · `credentials.test.ts` je Geheimnisform; CI grün, Lauf 51337730037 · 126997e51
- [x] Die Ausgabe wird mit `maskCredentials` maskiert, bevor sie in eines der beiden Protokolle geschrieben oder in der Oberfläche gezeigt wird (an `keptOutput`, `src/shared/autopilot/unattended-start.ts:260`, oder an der Stelle, an der beide Schreibwege zusammenlaufen, `failureFacts` `:136`). Der Rest der Ausgabe bleibt lesbar; Kürzung auf 64 000 Zeichen bleibt.
  - Prüfung: review · Fundstelle im Code und Gegenprobe mit mehreren Geheimnisformen · manual
  - Beleg: test · `start-output-secrets.test.ts`, auch geteilte Ausgabe und Kürzungsgrenze; CI grün, Lauf 51337730037 · 126997e51
- [x] Bereits geschriebene Verläufe werden beim Lesen maskiert: `output` aus `autopilot-runs.json` und `autopilot.json` geht beim Lesen durch `maskCredentials` (Leseschema `storedFailureFacts`, `src/shared/autopilot/unattended-start.ts:168`, genutzt in `runs.ts:85` und `watch.ts:92`).
  - Prüfung: review · Unit-Test mit altem Verlauf und altem Gedächtnis, die ein Geheimnis im Klartext tragen · manual
  - Beleg: test · `start-output-secrets.test.ts`: alter Verlauf und altes Gedächtnis; CI grün, Lauf 51337730037 · 126997e51

## Comments

- 2026-12-20, Triage: `ready-for-agent`. Entschieden: Maskiert wird mit dem vorhandenen Muster von `hasCredentials` (`src/shared/util/credentials.ts`), erweitert um Zuweisungen `*KEY=`, `*TOKEN=`, `*SECRET=`, `*PASSWORD=`, als neue gemeinsame Funktion `maskCredentials`; angewandt vor dem Schreiben (`keptOutput`) und beim Lesen alter Verläufe. Kriterien 2 und 3 entsprechend gefasst, Kriterium 2 neu.
- 2026-12-20, Triage: Fundstellen im Code von PR #115 geprüft. Abweichend von „Was passiert“: `keptOutput` steht in `unattended-start.ts:259–261`, `startedRun` in `runs.ts:130–151`; `storedFailureFacts` ist kein Teil von `watch.ts`, sondern das Leseschema in `unattended-start.ts:168`, das `watch.ts:92` (Gedächtnis, `failedStartOf` `:102–107`) und `runs.ts:85` (Verlauf) einbinden. Beide Schreibwege laufen über `failureFacts` (`unattended-start.ts:136`, aufgerufen in `runs.ts:148` und `watch.ts:344`). `hasCredentials` erkennt heute keine Zuweisungen wie `API_KEY=…`. Hinweis, nicht entschieden: `affected` (bis 50 Befehle zu je 4 096 Zeichen) wird ebenso gespeichert und kann Geheimnisse in Befehlszeilen tragen.
- 2026-12-23: Gebaut in Welle 1, Prüfung am Ende. Commit b05b3d582. Test vorher rot (52 Fälle), danach grün. `name: wert`, JSON-Paare und `--password x` erkennt die Maske nicht. Alte Einträge werden beim Lesen maskiert, der Klartext bleibt bis zum nächsten Schreiben in der Datei.
- 2026-12-23: Entscheidung des Nutzers: Auch die Vorbereitungsbefehle in `affected` werden maskiert, vor dem Schreiben und beim Lesen alter Einträge. Dateipfade bleiben beim Schreiben unverändert. Test vorher rot, danach grün.
- 2026-12-23, nach dem Review: ein Satz Muster für beide Masken (`maskCredentials`, `maskText`), dazu `github_pat_…`, JSON-Felder und `name: wert`, wenn der Wert wie ein Geheimnis aussieht. `affected` wird beim Lesen nur noch bei `setup-approval` maskiert, das Protokoll der App ebenso. Commits 8771b4ebc, cd45a3a76.
- 2026-12-23, Abgleich mit main: Beide Masken kennen nun Schlüssel von AWS, Slack und Google und JWT, auch abgeschnittene. `hasCredentials` ist unverändert. Tests vorher rot (7), danach grün. Commit adfbd08ad.
- 2026-12-23, letzte Befunde des Reviews: Meldungen wie „invalid bearer token“, „Unexpected token =“, `"token": null` und `localhost:3000?email=…` bleiben lesbar. Neu maskiert: JSON in JSON, `Authorization: token …`, `PASSWD=…`, URL-Passwörter mit `/`. Lange Ausgaben aus Punkten brauchen keine Sekunden mehr. `hasCredentials` ist unverändert. Tests vorher rot (16), danach grün. Commit 2d65f8e68.
- 2026-12-23, Prüfstand: CI grün, Lauf 51337730037 und `npm run quality:change` (Exit 0) auf 126997e51; bereit zur Prüfung.

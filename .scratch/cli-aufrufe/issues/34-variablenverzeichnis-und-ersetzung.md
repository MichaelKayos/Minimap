---
stage: verify
---

# 34: Verzeichnis der Vorlagenvariablen und eine Ersetzung, genau wie heute

**What to build:** In `src/shared/template-variables/` das Verzeichnis aller heutigen Variablen und die eine Funktion `substitute`; Sitzungs-, Einstiegs-, Worktree- und Setup-Vorlagen nehmen sie, mit genau dem heutigen Ergebnis.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Jede heutige Variable aus dem Variablen-Inventar ist ein Eintrag mit `id`, Namen de und en, Aliasen, Beschreibung (Katalog der UI, de und en), Kontext, `uses` und Resolver; die Formatierungen der Werte (`referenzen`, `beschreibung`, `datei` als `@pfad`) liegen im Resolver.
  - Prüfung: standard · Unit-Test über das Verzeichnis: Namen in de und en, keine Kollision, Beschreibung in beiden Sprachen, Resolver, mindestens ein `uses`, Beispielwert aus `fixtures/vorlagenvariablen/` · manual
- [x] `fill` (`workflow/prompt.ts:273`), `freeSessionPrompt`, `fillWorktreePlaceholders` (`git/worktree-agent.ts:80`) und `fillPlaceholders`/`fillSection` (`setup/templates.ts:58-65`) rufen `substitute`; kein eigenes Muster mehr.
  - Prüfung: review · Suche im Code nach eigenen `{{…}}`-Mustern · manual
  - Beleg: commit · Suche: prompt.ts, worktree-agent.ts, setup/templates.ts rufen substitute, kein eigenes Muster · 7d8ee0892
- [x] Grammatik der Namen nach der Spec (`^[a-z][a-z0-9-]*$`, Präfix `baustein:`); jeder heutige Name passt; ein Name außerhalb bleibt Text.
  - Prüfung: standard · Unit-Tests der Grammatik · manual
  - Beleg: test · substitute.test.ts: Namen nach Grammatik, baustein:, Name außerhalb bleibt Text · 7d8ee0892
- [x] Unbekanntes bleibt stehen wie heute; `substitute` nennt es in `unknown`; eine bekannte Variable ohne Wert ergibt leer, Leerraum am Zeilenende fällt weg.
  - Prüfung: standard · Unit-Tests · manual
  - Beleg: test · substitute.test.ts: Unbekanntes bleibt und steht in unknown, leer ohne Leerraum am Zeilenende · 7d8ee0892
- [x] Ergebnis wie heute: `builtin-templates.test.ts`, `board.prompts.test.ts`, `templates.test.ts`, `setup.test.ts`, die Tests von `worktree-agent.ts` und `direct-start.ts` ohne Änderung der Erwartung grün.
  - Prüfung: standard · bestehende Tests · manual
  - Beleg: test · builtin-templates, board.prompts, templates, setup, worktree-agent in 34 ohne Änderung grün · f2820aecc
- [x] Die Pflichtplatzhalter (`workflow/config.ts:364-387`) kommen aus `uses`.
  - Prüfung: standard · Test von `missingPlaceholders` grün · manual
  - Beleg: test · registry.test.ts Pflichtplatzhalter je Vorlage über uses; missingPlaceholders · 7d8ee0892

## Comments

- 2026-12-21 (Umsetzung, Writer): Verzeichnis in `src/shared/template-variables/` (`registry.ts`, je Kontext `ticket.ts`, `feature.ts`, `epic.ts`, `worktree.ts`, `setup.ts`; Grammatik `grammar.ts`, Wörter der Werte `labels.ts`), eine Ersetzung `substitute.ts` → `{ text, unknown, used }`; Beschreibungen unter `templateVariables` im Katalog de/en; Beispielkontext `fixtures/vorlagenvariablen/kontext.json`. Der Auftrag nach Phase und Typ zog aus `workflow/prompt.ts` nach `workflow/session-tasks.ts` (sonst Zyklus über das Verzeichnis). Eine Variable, die in einer Vorlage nicht gilt (`uses`), bleibt stehen wie Unbekanntes; so setzt der Worktree-Schritt `{{worktree}}` in einer Ticket-Vorlage weiter erst beim Start ein. Leerraum am Zeilenende fällt nur dort weg, wo eine Variable ohne Wert stand; das breitere Kürzen von heute bleibt als Nachschritt in `fillWorktreePlaceholders` (sobald ein Platzhalter stand) und `freeSessionPrompt` (immer), damit das Ergebnis gleich bleibt. `{{section}}` nimmt das Zeilenende über `takesLineEnd` mit. Abweichungen: `datei` in der freien Session bekommt die Erwähnung `@pfad` weiter fertig vom Renderer (sie entsteht dort aus mehreren Pfaden mit Quoting), der Resolver setzt sie nur ein; die Setup-Namen bleiben in beiden Sprachen englisch (`project`, `tickets`, `section`), `projekt` kommt mit 36. Workflow-Knoten (`bindings.ts`) bleiben für 35.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in d8456e33d, f2820aecc, 0c9fac971, 047febe02. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 5 von 6; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Offen: Kriterium 1: Einträge, Namen de/en, Resolver, `uses` und Beispielwert belegt (registry.test.ts); die Erwähnung `@pfad` für `datei` baut weiter der Renderer, nicht der Resolver.
  - Von Hand prüfen: Namen des Setups bleiben in beiden Sprachen englisch (project, tickets, section); freie Session mit mehreren Dateien: Erwähnung `@pfad`.
- 2026-12-23 (Nutzerentscheidung, Orchestrator): Kriterium 1 bleibt offen, in Folgeticket 44 verschoben (Erwähnung `@pfad` für `datei` im Variablenverzeichnis statt im Renderer). Das Ticket bleibt in der Prüfspalte.

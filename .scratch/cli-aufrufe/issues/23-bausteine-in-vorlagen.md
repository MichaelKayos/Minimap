---
stage: verify
---

# 23: Sitzungs- und Setup-Vorlagen nehmen Bausteine aus dem Katalog

**What to build:** Die eingebauten Sitzungsvorlagen (`shared/workflow/builtin-templates.ts`, `prompt.ts`) und Setup-Vorlagen (`shared/setup/content/`) binden wiederholte Sätze („Lies zuerst CLAUDE.md …“, „eine Frage nach der anderen“, Worktree-Absatz) als Bausteine über Vorlagenvariablen ein; ihr eigener, einstellbarer Weg bleibt.

**Type:** task

**Blocked by:** 15, 34

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Rund 15 Wiederholungen je Sprache durch Bausteine ersetzt, der rohe Text eingebauter Vorlagen zeigt `{{baustein:…}}` (Q14); der gefüllte Text einer unveränderten Vorlage ist Byte für Byte wie vorher.
  - Prüfung: standard · Tests auf den gefüllten Text (`board.prompts.test.ts`, `setup.test.ts`) ohne Änderung der Erwartung grün; Tests auf den rohen Text (`builtin-templates.test.ts`) ändern sich nur, wo sie einen ersetzten Satz nennen · manual
  - Beleg: test · bausteine.test.ts roh {{baustein:…}}; board.prompts.test.ts und Setup-Tests unverändert grün · 7d8ee0892
- [x] Benutzervorlagen in `.minimap/templates`, `userData/templates` und `setup-templates/` wirken wie heute; ein Baustein darin wird gefüllt, ein unbekannter bleibt stehen.
  - Prüfung: standard · Tests mit Benutzervorlage · manual
  - Beleg: test · bausteine.test.ts: Benutzervorlage füllt Baustein, unbekannter bleibt, jede Vorlagenart · 7d8ee0892
- [x] Ein überschriebener Baustein wirkt in allen Vorlagen, die ihn einbinden.
  - Prüfung: standard · Test · manual
  - Beleg: test · bausteine.test.ts, autopilot/start-ticket-texts.test.ts: überschriebener Baustein wirkt überall · 7d8ee0892

## Comments
- 2026-12-21 (Umsetzung, Writer): Bausteine als `{{baustein:<name>}}` über die geschlossene Tafel `template-variables/bausteine.ts` (claude-md-zuerst, claude-md-und-agents, eine-frage, warten, bericht, autopilot-worktree, zusatzaenderungen → `delivery.explain-changes`, fremde-daten → `block.untrusted`); 34 Stellen je Sprache in eingebauten Vorlagen, den Vorgaben aus `prompt.ts` und `init-session`. `substitute` setzt sie mit `TemplateContext.texts` (`PromptTextOf`) ein; die Füllfunktionen nehmen ohne Angabe die Vorgaben der Sprache. Abweichungen: Oberfläche über Store `prompt-texts` (Vertrag `prompts.texts`), Setup-Route über `prompts.filled`, Autopilot über ein frisches Lesen von `prompts.json` (`main/prompts/read-texts.ts`), weil `compose.ts` den Dienst dort nicht hergeben kann. Offen: `delivery.rework` (Nacharbeit) hat `{{column}}` und bleibt Vorgabe; der Worktree-Absatz aus `git/worktree-agent.ts` ist kein Vorlagentext und nicht Teil dieses Tickets; der Startschritt im Hauptprozess und Vorlagen aus Erweiterungen (`onStartAsked`) füllen keine Bausteine. Aufzeichnungen der Vorgaben `*-vorgabe` neu (vor der Änderung aufgezeichnet).
- 2026-12-21 (Umsetzung, Writer): Der Autopilot nimmt Bausteine jetzt aus dem einen Dienst der Prompttexte statt aus einem frischen Lesen von `prompts.json`: `compose.ts` gibt `prompts` (aus `settingsParts`) an `autopilotWiring`, `UnattendedStartParts.prompts` reicht ihn an `createUnattendedStart`, `filledPrompt` in `autopilot/start-ticket.ts` fragt `prompts.filled(id, language)` in der Sprache des Starts (ohne Dienst die Vorgaben). `main/prompts/read-texts.ts` und sein Test entfallen. Dafür darf `compose.ts` als Kompositionswurzel 450 Codezeilen haben (`eslint.config.js`, `docs/architecture.md`). Test: `tests/unit/main/autopilot/start-ticket-texts.test.ts` mit echtem `createPrompts` und einer Abweichung in den App-Daten (rot vor der Änderung).
- 2026-12-23 (Übergabe zur Prüfung): gebaut in 2f3a18d9b, 4a23a3d1b, 5b4f6f6c1, d7c960756, 8a7d4fa18, ba289e811. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 3 von 3; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Von Hand prüfen: Benutzervorlage unter `.minimap/templates` mit Baustein aus dem Dialog starten; Session aus einer Erweiterung mit Baustein.

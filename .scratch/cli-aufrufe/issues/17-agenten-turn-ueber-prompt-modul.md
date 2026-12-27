---
stage: verify
---

# 17: Agenten-Turn über das Prompt-Modul

**What to build:** Die Entscheidung des Agenten-Turns (`PROVIDER_CONTEXT`, `DECISION_JSON` in `adapters/turn-stream.ts`) kommt aus dem Katalog; Claude (stdin) und `agy` (`--print=`) nehmen dieselbe Zusammensetzung mit dem Schutzsatz.

**Type:** task

**Blocked by:** 13, 14, 15

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `turn.decision` in de und en im Katalog; `DECISION_JSON` geht als gesperrtes Schema mit `ComposedInput.schema` an den Aufruf.
  - Prüfung: standard · wörtliche Tests de und en; en ohne Unterschied zur Aufzeichnung · manual
  - Beleg: test · recordings/provider-turn.test.ts: stdin und --print= de/en, Schema für --json-schema · 7d8ee0892
- [x] `formatTurnPrompt` ist entfernt; nach P6 (Nutzerentscheidung 2026-12-23) lehnt der Schutzsatz Überlänge mit `too-large` ab, statt zu kürzen, und entfernt Steuerzeichen (P5); der Test aus 13 bleibt grün.
  - Prüfung: standard · Test aus 13 grün · manual
  - Beleg: test · shared/prompts/compose.test.ts „Agenten-Turn lehnt Überlänge ab“ und „entfernt Steuerzeichen“; claude-provider/turns.test.ts und gemini-provider/turns.test.ts: too-large vor jedem Start (P6) · 2c058952d
  - Beleg: commit · `formatTurnPrompt` und `PROVIDER_CONTEXT` kommen in src/ und tests/ nicht mehr vor; `composeTurnPrompt` mit `overflow: 'refuse'` in src/shared/prompts/compose.ts:57-68 · 2c058952d
- [x] Mit App-Sprache `de` geht die deutsche Fassung ans Modell, als sichtbarer Unterschied der Aufzeichnung im selben Commit; das Modell wird weiter angewiesen, in der Sprache des Nutzers zu antworten. Das gilt auch für Agenten-Turn und Inbox (Q14).
  - Prüfung: review · Unterschied der Aufzeichnung im Commit · manual
  - Beleg: commit · fixtures/prompts/provider-turn/*.de.txt neu als sichtbarer Unterschied · 73cf2b0d0

## Comments
- 2026-12-21 (Umsetzung, Writer): Neu `src/shared/prompts/compose.ts`: `ComposedInput { kind, value, schema? }` mit den Arten der Spec (`ComposedInput` und `ComposedKind` noch nicht exportiert, sonst meldet fallow ungenutzte Typen; 02 und 16 exportieren sie, sobald der Startdienst sie nimmt), `PromptText` (wirksamer Text je Kennung), `defaultPromptText` (englische Vorgabe ohne Dienst), `DECISION_JSON` (aus `adapters/turn-stream.ts` hierher, gesperrt: kein Teil eines überschreibbaren Texts, in jeder Sprache gleich) und `composeTurnPrompt(prompt, decision, 'stdin-text' | 'argument')`: `turn.decision` + `\n\n` + Prompt durch den Schutzsatz (`guardText`, 64 KiB in Bytes, `clip`, Steuerzeichen `strip`), Ergebnis mit `schema`. `formatTurnPrompt`, `PROVIDER_CONTEXT` und `DECISION_JSON` sind aus `turn-stream.ts` entfernt. Claude (`claude-provider/turns.ts`) nimmt `composed.value` als stdin und `composed.schema` an der bisherigen Stelle von `--json-schema`; `agy` (`gemini-provider/turns.ts`) `--print=${value}` und `--json-schema=${schema}`; Reihenfolge der Argumente unverändert; ein abgewiesener Prompt ergibt `invalid-input` vor `started` (bei Claude jetzt mit der Prüfung der Eingabe in `checkedTurn`, also vor Verfügbarkeit und Anmeldung; abgewiesen werden kann er praktisch nicht, weil die Entscheidung nie leer ist). Der Test aus 13 steht mit denselben Erwartungen in `tests/unit/shared/prompts/compose.test.ts` (die alte Datei `tests/unit/main/adapters/turn-stream.test.ts` ist weg, weil die Funktion weg ist). Verhaltensänderung neben dem Wortlaut: Steuerzeichen (NUL, C1, einzelnes `\r`) werden jetzt entfernt und `\r\n` wird `\n`; bisher ging der Text roh durch (als Argument von `agy` wäre NUL ein Fehler beim Start). Abgelehnt wird nichts, damit kein heute laufender Turn scheitert. Wiring: Der Dienst `createPrompts` entsteht jetzt einmal im Zusammenbau (`src/main/app/prompt-parts.ts`, `settingsParts`: Einstellungen, Sprache, Prompttexte; `compose.ts` bleibt bei 400 Zeilen), geht als `prompts` in die Routen (`RouteDependencies`, `all.ts` baut keinen eigenen mehr) und als Thunk `prompts` an `AppParts.logged` (optional, sechster Parameter); `host-parts.ts` gibt `promptText` an `claudeProvider` und `geminiProvider`, die ihn an die Turns reichen. Ohne Dienst (E2E-Einstiege, Fakes) gilt die englische Vorgabe. Wortlaut de: `turn.decision` endet jetzt mit „Schreibe den body in der Sprache des Nutzers.“, damit das Modell mit deutscher Anweisung nicht ins Deutsche wechselt (P2, Q14); en unverändert. Aufzeichnungen: `fixtures/prompts/provider-turn/claude-stdin.de.txt` und `agy-print.de.txt` neu (der sichtbare Unterschied), `*.en.txt` und `decision-schema.en.json` Byte für Byte gleich; der Test geht jetzt durch `createPrompts` mit App-Sprache de/en und die echten Turn-Adapter. Die Zeile zum Agenten-Turn in `catalogue-sources.test.ts` ist weg (der Weg ist umgezogen). Inbox: Ihre Zustellung läuft über diese Turns, bekommt also mit `de` die deutsche Entscheidung; der Rahmen der Inbox (Rolle, „Allowed recipients:“) bleibt für 18. Tests: `compose.test.ts` (9), `provider-turn.test.ts` (5), je ein Fall in `claude-provider/agent-provider.test.ts` und `gemini-provider/provider.test.ts` (Dienst bis zum Turn durchgereicht), ein Fall in `app/compose.test.ts` (Thunk an `logged` liefert mit fester Sprache de den deutschen Text).
- 2026-12-21 (Entscheidung, Nutzer): Agenten-Turn lehnt Überlänge ab (too-large) statt zu kürzen.
- 2026-12-22 (Interview, Orchestrator): Kriterium 2 (Kürzen über den Schutzsatz) ist durch P6 abgelöst: der Agenten-Turn lehnt Überlänge mit `too-large` ab, statt zu kürzen; die Inbox kürzt weiter je Abschnitt in ihrem Budget.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in 73cf2b0d0, e7955e9d6, 9efea4c43, d377dbe65; dazu 40fbb9d5c (P6). CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 2 von 3; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Offen: Kriterium 2: `formatTurnPrompt` ist entfernt und der Test aus 13 steht in `compose.test.ts`; das Kürzen über den Schutzsatz ist durch P6 (`too-large` statt Kürzen) ersetzt, ein Nachtrag im Kriterium fehlt.
  - Von Hand prüfen: deutscher Turn mit Claude und `agy` antwortet in der Sprache des Nutzers; Nachtrag P6 zu Kriterium 2.
- 2026-12-23 (Nutzerentscheidung, Orchestrator): Kriterium 2 nach P6 umformuliert (zu lang → `too-large`, nicht gekürzt) und abgehakt. Offen bleibt die Handprüfung (deutscher Turn mit Claude und `agy`); das Ticket bleibt in der Prüfspalte.

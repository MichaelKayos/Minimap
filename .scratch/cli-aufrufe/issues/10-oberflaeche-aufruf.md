---
stage: verify
---

# 10: Teil „Aufruf“ in Einstellungen › Anbieter

**What to build:** Der abgenommene Clickdummy als Teil der App: je Anbieter (außer Ollama) Programm mit Wählen und Zurücksetzen, Weg, Vorschau des Aufrufs, Werte mit Ändern, Entfernen und Zurücksetzen, Zusatzargumente, Zusatzvariablen (Name, Wert, geheim) und „Alle zurücksetzen“; bei Codex die RPC-Werte lesend.

**Type:** task

**Blocked by:** 07, 08, 09

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Wie im abgenommenen Clickdummy; Texte nur aus `src/shared/i18n/de/` und `en/`.
  - Prüfung: review · Vergleich mit dem Clickdummy in der App · studio
- [ ] Ändern, Entfernen und Zurücksetzen eines Werts ändern die Vorschau sofort; der nächste Start nimmt genau den gezeigten Aufruf.
  - Prüfung: standard · Komponententest mit der Fake-API und E2E-Journey mit Fake-CLI · manual
- [x] Die Ersetzung der Einstellung der Codex-Terminals: der alte Ort zeigt das Programm nicht mehr doppelt.
  - Prüfung: standard · Komponententest · manual
  - Beleg: test · SettingsProviderChecks.test.ts: „Programm für neue Codex-Terminals“ nicht mehr angezeigt · 7d8ee0892
- [ ] Ein Grund (`flag-locked`, `flag-unknown`, `value-invalid`, `program-missing`, `program-incompatible`) steht als Wort am Wert, an der Zusatzvariable oder am Programm; ohne lesbare Hilfe „nicht prüfbar“.
  - Prüfung: standard · Komponententest je Grund · manual
- [ ] Zusatzvariablen: Hinzufügen, Ändern, Entfernen; geheime Werte und Minimaps feste Variablen erscheinen nur gekürzt, auch in der Vorschau.
  - Prüfung: standard · Komponententest mit der Fake-API · manual
- [x] Live geprüft bei 1280 und 1030 px.
  - Prüfung: standard · Screenshots im Ticket · studio
  - Beleg: live · `npm run live`, Codex › Chat: `.scratch/cli-aufrufe/bilder/aufruf-codex-schluessel-1280.png` und `-1030.png`; bei 1030 px brechen `-c model_providers.openai_chatgpt_plan.request_max_retries` und `…stream_max_retries` nach `openai_chatgpt_plan.` um, nicht mehr mitten im Wort (`ProviderCallKey`, `keyParts`); dazu `prototype/aufruf/bilder/live/` (9b3ff74a3) für Claude und Antigravity · c5849df8a
- [ ] Alle Wege des Anbieters erscheinen, auch Proben, Sitzungsbefehle und Kontingent; Wege ohne einstellbaren Eintrag nur lesend; eine Probe zeigt je Aufruf eine eigene, echte Zeile statt der Vereinigung aller Wörter (Q19).
- [x] Die Spalte von „Aufruf“ ist 860 px breit wie „Vorlagen“ (Q20).
  - Beleg: commit · settings-page.css: data-section calls mit 860 px wie workflow-templates · c5af8c724
- [x] Einzelne Werte speichern sofort; Zusatzargumente und Zusatzvariablen erst mit „Übernehmen“ (Q21).
  - Beleg: test · ProviderCallSection.test.ts: Wert sofort gespeichert, Zusätze erst mit „Übernehmen“ · 7d8ee0892
- [x] Das Fenster bekommt den Wert einer geheimen Zusatzvariable nie, nur ob er gesetzt ist; Bearbeiten ersetzt ihn, gelesen wird er nicht zurück (Q22).
  - Beleg: test · cli-calls-window.test.ts: kein geheimer Wert ans Fenster, keep behält, value ersetzt · 7d8ee0892
- [x] „Aufruf“ zeigt je Weg nur die Namen der dort benutzten Variablen, jeder mit Verweis auf seinen Eintrag in Vorlagen › Variablen; die volle Liste steht nur im Reiter (Q23).
  - Beleg: test · ProviderCallSection.test.ts, call-view.node.test.ts: benutzte Variablen mit Verweis auf Vorlagen › Variablen · 7d8ee0892
- [x] Die Kopierzeile ist unter Windows in PowerShell-Schreibweise, sonst POSIX-Shell (Q24).
  - Beleg: test · copy-line.node.test.ts, ProviderCallSection.test.ts: PowerShell unter Windows, sonst POSIX · 7d8ee0892
- [ ] Abweichungen vom Clickdummy nur nach Q19–Q24 (Q18).
- [x] Nachtrag 2026-12-22 (Q48): Die Folge einer Lockerung steht als kurzes Wort, kein Satz (etwa „liest Hooks“), in de und en; `--strict-mcp-config` und `tools` des Chats stehen fest (Q47).
  - Beleg: test · consequence-words.test.ts (Wörter de/en, Q48), chat-protocol.test.ts (strict-mcp-config und tools fest, Q47) · 7d8ee0892

## Comments
- 2026-12-22 (Interview, Orchestrator): Entscheidungen Q18–Q24 in der Spec; Kriterien oben ergänzt.
- 2026-12-22 (Umsetzung, Writer): Entwürfe aus `prototype/aufruf/` nach `src/renderer/src/components/settings/ProviderCall*.vue` (Abschnitt `calls` in Anbieter, 860 px), Logik in `settings/call-view.ts` und `settings/copy-line.ts`, Schreiben über den Store `stores/cli-calls.ts`, Texte unter `cliCalls.view`. Vertrag: `cliCalls.preview` mit `calls` (je Aufruf von Proben und Befehlen der Sessions, `shared/cli-calls/path-calls.ts`, Q19) und `variables` (Q23); geheime Zusatzvariablen nur als `{ secret, set }`, Speichern mit `keep` behält den Wert (Q22); neu `cliCalls.program` (lesen, Dateidialog, zurücksetzen) über `ProgramLookup`. Q19 „nur lesend“: ohne Richtlinienwert zeigt „Werte“ nur die festen Werte (offen); Zusatzargumente und -variablen nimmt jeder Weg (auch `claude.background`, Q26). Q23-Verweis auf `workflow-templates` mit Ziel `variable-<id>` (wirkt mit 38). Q24: PowerShell ab 7.3 (JSON-Argumente mit `"` gehen in Windows PowerShell 5.1 kaputt). Der alte Ort (Verbindungen und Diagnose) zeigt nur noch die Installation; `executable-note.ts` entfernt. Offen: `flag-unknown`/„nicht prüfbar“ je Zusatzargument (die Hilfe der CLI kommt nicht ins Fenster), Version des Programms, E2E-Journey mit Fake-CLI, Live-Prüfung bei 1280/1030 px. Kriterien nicht abgehakt.
- 2026-12-22 (Fixer, Review PR #315): Q48: Folgen als Wörter in `src/shared/i18n/{de,en}/cli-calls.ts` (`consequence-words.test.ts`); Clickdummy-Texte angeglichen.
- 2026-12-22 (Fixer, Review von #315): „Claude Code im abgesicherten Modus starten“ schreibt die vier Wege über eine Store-Aktion `setClaudeSafeMode` mit einem Ergebnis und zeigt „Nicht gespeichert“, wenn einer scheitert (`ProviderClaudeSafeMode.test.ts`). Der Name eines Modus in der Wahl ist die reine Funktion `modeName` (`settings/profile-view.ts`, mit `namedMode` aus `sessions/new-session-options.ts`, ohne Cast). `providers.executable` nimmt nur noch `test`; Wählen und Zurücksetzen des Programms gehen allein über `cliCalls.program` (gespeichertes Format unverändert). Ungenutzte Texte entfernt: `explanation` der `permissionModes` und `geminiModes`, `providerSettings.automatic`, `choose`, `reset`, `test` (de, en). Die Ausnahme von `max-lines` für `src/main/app/compose.ts` entfällt (gemessen 384 Codezeilen vor dem Merge von 5b0259d95).
- 2026-12-23 (Live-Prüfung, Polish): Parität zum Clickdummy (Q18): Version des Programms je Anbieter („Bereit · Version 2.1.355“, Codex 0.175.0) und je Zusatzargument „unbekannt“ (`flag-unknown`) oder „nicht prüfbar“ kommen jetzt ins Fenster: `cliCalls.preview` gibt `extraStates`, `cliCalls.program` `version`; die Hilfe holt `ProgramLookup.help` über `AgentPrograms.help` (claude `--help`, codex `app-server --help` bzw. `--help`, `agy --help`), gecacht je Programm; `extraStates` in `shared/cli-calls/extras.ts`; Texte unter `cliCalls.view.version` und `cliCalls.states.{unknown,unchecked}` (Commits 206adfda8, 2f10bccb4). Live bei 1280 und 1030 px in `npm run live` (Wegwerf-Umgebung): `prototype/aufruf/bilder/live/aufruf-claude-chat-*.png` (Zusatz `--frei` aus der echten Hilfe „unbekannt“), `aufruf-codex-chat-*.png`, `aufruf-antigravity-*.png` („Programm fehlt“). Abgleich mit dem Clickdummy ohne Lücke außer: bei 1030 px brechen die langen Codex-Schlüssel `-c model_providers…request_max_retries` mitten im Wort um (nicht geändert). Kriterien nicht abgehakt.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in 00bef850a, 4d47df0e4, c5af8c724, 93c8dd5b9, e0a6b7ba7, ba0d69e11, a4eacff96, 625816d5e, 2964c1777, 206adfda8, 2f10bccb4; dazu 9b3ff74a3 (Live-Bilder), 360ee1d43 (Q48), a8e76e325 (Q47), a9354f6e6, 0b6f906e5, dfead2c40. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 7 von 14; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Offen: Kriterium 1: Abgleich mit dem abgenommenen Clickdummy steht aus; bei 1030 px brechen die langen Codex-`-c`-Schlüssel mitten im Wort um; Kriterium 2: Vorschau folgt sofort (ProviderCallSection.test.ts) und gleicht dem Start (preview-agreement.test.ts); keine E2E-Journey mit Ersatz-CLI für einen Richtlinienwert, `profil-beim-start` deckt nur eine Profilabweichung; Kriterium 4: flag-locked, value-invalid, flag-unknown, „nicht prüfbar“ und program-missing getestet; `program-incompatible` und ein Grund an einem Richtlinienwert ohne Komponententest; Kriterium 5: Hinzufügen, Ersetzen und Verbergen getestet; Entfernen einer Zusatzvariable ohne Test; Kriterium 6: Bilder bei 1280 und 1030 px liegen unter `prototype/aufruf/bilder/live/` (9b3ff74a3); bei 1030 px brechen die Codex-`-c`-Schlüssel mitten im Wort um, nicht behoben; Kriterium 7: alle Wege und eine Zeile je Probe getestet; auf Wegen „nur lesend“ bleiben Zusatzargumente und Zusatzvariablen änderbar; Kriterium 13: Abgleich mit dem Clickdummy von Hand steht aus; der Umbruch bei 1030 px ist keine Abweichung nach Q19–Q24.
  - Von Hand prüfen: Umbruch der Codex-`-c`-Schlüssel bei 1030 px; Teil „Aufruf“ neben dem Clickdummy; ob Zusätze auf Wegen „nur lesend“ (etwa `claude.sessions`) änderbar bleiben sollen; `attachCommand` nimmt die zwischengespeicherte Hilfe (bekannt, offen).
- 2026-12-23 (Polish, Writer): Umbruch der langen Codex-`-c`-Schlüssel behoben: `ProviderCallKey.vue` setzt `<wbr>` nach jedem Punkt (`keyParts` in `settings/call-view.ts`, Test in `call-view.node.test.ts`) und `overflow-wrap: break-word` statt `anywhere`, unter „Werte“ und „Feste Werte“. Live bei 1280 und 1030 px in einer Wegwerf-Umgebung (`bilder/aufruf-codex-schluessel-*.png`); Kriterium 6 abgehakt (c5849df8a). Kriterium 1 (Abgleich mit dem Clickdummy) bleibt offen.

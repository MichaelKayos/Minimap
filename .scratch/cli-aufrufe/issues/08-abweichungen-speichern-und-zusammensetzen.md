---
stage: verify
---

# 08: Abweichungen speichern, zusammensetzen und zurücksetzen, mit `claudeSafeMode`

**What to build:** Abweichungen der Richtlinienwerte, Zusatzargumente und Zusatzvariablen je Weg in `userData/cli-calls.json`, gelesen mit Valibot, wirken über die Zusammensetzung auf jeden Start und auf die Vorschau; Zurücksetzen je Wert und je Anbieter; `claudeSafeMode` zieht in den Eintrag `safe-mode`.

**Type:** task

**Blocked by:** 03, 04, 05, 06, 07

**Status:** ready-for-agent — braucht den Schlüssel `claudeSafeMode` aus dem Merge von `feature/agenten-zugriff`

## Abnahmekriterien

- [x] Das Schema von `cli-calls.json` (aus 07) bekommt `paths` mit `entries`, `extra` und `env` (`profiles` kommt in 29); ein ungültiger Eintrag fällt weg und steht als `cli-calls.invalid` im Protokoll, der Rest wirkt; eine Abweichung auf einen unbekannten oder jetzt festen Eintrag wirkt nicht.
  - Prüfung: standard · Tests mit kaputter und alter Datei unter `fixtures/cli-aufrufe/` · manual
  - Beleg: test · stored.test.ts, main/cli-calls/overrides.test.ts: kaputte Datei, ungültiger Teil fällt weg, cli-calls.invalid ohne Wert · 7d8ee0892
- [x] Ändern, Entfernen und Zurücksetzen je Richtlinienwert, „Alle zurücksetzen“ je Anbieter; danach ist der Aufruf wieder genau die Vorgabe.
  - Prüfung: standard · Test: nach Zurücksetzen gleich der Aufzeichnung aus 02–06 · manual
  - Beleg: test · main/cli-calls/overrides.test.ts: nach Zurücksetzen je Wert und je Anbieter gleich der Vorgabe · 7d8ee0892
- [x] Zusatzargumente als Liste je Weg, vor `--` und vor dem Prompt; ein Treffer auf einen Protokolleintrag oder Wert je Aufruf wird beim Speichern mit `flag-locked` abgewiesen; ein Flag, das `--help` nicht nennt, ergibt beim Start `flag-unknown` (Claude, Codex und `agy`, mit den Proben aus 03–05).
  - Prüfung: standard · Tests je Grund · manual
  - Beleg: test · overrides.test.ts (flag-locked je Grund beim Speichern), codex/call.test.ts, help-probe.test.ts, turns.test.ts (flag-unknown je CLI beim Start) · 7d8ee0892
- [x] Zusatzvariablen als Paare aus Name und Wert je Weg, optional `secret`; Name nach `^[A-Za-z_][A-Za-z0-9_]*$` und ohne NUL im Wert, sonst `value-invalid`; ein Name, der eine feste Variable (Tokens, Tür, Endpunkt, `CODEX_HOME`, `MINIMAP_*`, Variablen der Allowlist, die Minimap selbst setzt) trifft, wird beim Speichern mit `flag-locked` abgewiesen; geheime Werte stehen gekürzt in Vorschau und Protokoll. Zurücksetzen nimmt alle Zusatzvariablen des Wegs weg.
  - Prüfung: standard · Tests je Grund und Test: Prozess bekommt die Variable, Vorschau kürzt den geheimen Wert · manual
  - Beleg: test · overrides.test.ts: Name, NUL, feste Variable, Prozess erhält Variable; preview.test.ts: Geheimnis ganz verborgen (Q22) · 7d8ee0892
- [x] `preview(pathId)` nimmt dieselbe Zusammensetzung wie der Start; Werte je Aufruf als Platzhalter, Tokens gekürzt.
  - Prüfung: review · Test: Vorschau mit eingesetzten Werten gleich dem gestarteten Aufruf · manual
  - Beleg: test · preview-agreement.test.ts: Vorschau gleich Start auf jedem Weg des Katalogs · 7d8ee0892
- [x] Schreiben (auch Zusatzvariablen) nur aus dem Fenster (`clients: ['window']`); Erweiterungs-Host, CLI `minimap` und Agenten-API werden abgewiesen.
  - Prüfung: review · Test des Vertrags je Art der Verbindung · manual
  - Beleg: test · ipc/routes/cli-calls.test.ts: nur das Fenster schreibt, jede andere Verbindungsart abgewiesen, keine Agenten-Operation · 7d8ee0892
- [x] Migration von `claudeSafeMode`: ohne Eintrag in `cli-calls.json` gilt der alte Schlüssel beim ersten Lesen, danach nur `cli-calls.json`; Eintrag in `docs/breaking-changes.md`.
  - Prüfung: standard · Test: Datei mit `claudeSafeMode: true` ergibt `--safe-mode` in den Wegen, die es heute setzen · manual
  - Beleg: test · overrides.test.ts: claudeSafeMode true ergibt --safe-mode, danach nur cli-calls.json; docs/breaking-changes.md · 7d8ee0892
- [x] Eine Änderung wirkt auf den nächsten Start; laufende Prozesse bleiben unberührt. Ein Grund hält einen Autopilot- oder Inbox-Lauf an und steht als Wort am Lauf.
  - Prüfung: standard · Test mit laufendem Fake-Prozess und unbeaufsichtigtem Lauf · manual
  - Beleg: test · overrides.test.ts (laufender Start unberührt), provider-config.test.ts, delivery-chain.test.ts, call-stops.test.ts (Grund als Wort) · 7d8ee0892
- [x] Nachtrag 2026-12-22 (Review): Ein Zusatzargument trifft einen festen Wert auch nicht über einen anderen Namen: Codex `-c` auf eine Tabelle über oder einen Schlüssel unter einem festen (`model_providers={…}`, `shell_environment_policy.exclude.0`) und Claude-Aliase (`-r`, `--allowed-tools`, `--disallowed-tools`, `--x=wert`, `-rwert`) sind `flag-locked`; einstellbare Geschwister bleiben frei.
  - Beleg: test · extras-locked.test.ts: -c-Tabellen, Aliase -r/--allowed-tools flag-locked, Geschwister frei · 7d8ee0892
- [x] Nachtrag 2026-12-22 (Review): Ein Grund des Startdiensts erreicht den Nutzer als Art und Wort (`refusalFailure`) bei `--bg`, Autopilot, Befehlen der Sessions, `attach` und dem Start im Terminal; nativer Turn und Probe behalten ihn statt `unsupported`.
  - Beleg: test · claude-cli/refusals.test.ts, claude-native/refusals.test.ts, start-terminal.test.ts: Grund als Art und Wort · 7d8ee0892
- [ ] Nachtrag 2026-12-22 (Review): Proben nehmen ihre gespeicherten Abweichungen (Vorschau = Start): `--version` der Programmsuche (auch `safe-mode`, Q29), die Proben von Codex und `agy`; `antigravity.quota` prüft Zusätze gegen `agy --help`; `claude.terminal` fragt vor dem Start die Hilfe (`terminalHelp`), ein vertipptes Flag ist `flag-unknown`, bevor die PTY startet.
- [x] Nachtrag 2026-12-22 (Q49): Autopilot und `claude.background` nehmen Zusätze wie `--dangerously-skip-permissions` (Pro-Modus); nur die Sperre von Q45 gegen `full` bleibt.
  - Beleg: test · extras-locked.test.ts, autopilot-preview.test.ts: --dangerously-skip-permissions frei auf Hintergrund und Autopilot (Q49) · 7d8ee0892
- [x] Nachtrag 2026-12-22 (Q29): `--safe-mode` gilt auf allen vier Wegen: Chat, versiegelte Prüfung, Probe und Kontingent, wie die Spec sagt; der Code (bisher nur Chat und versiegelte Prüfung) zieht nach.
  - Beleg: test · claude-paths-recording.test.ts: --safe-mode in Probe, Anmeldung, Kontingent; claude-recording.test.ts im Chat (Q29) · 7d8ee0892

## Comments

- 2026-12-21 (Umsetzung, Writer): Abweichungen je Weg in `cli-calls.json` (`paths` mit `entries`, `extra`, `env`) gelesen mit Rückfall und `cli-calls.invalid` (`src/shared/cli-calls/stored.ts`), Vorschau mit derselben Zusammensetzung (`preview.ts`), Dienst `createCliCallOverrides` mit Ändern, Zurücksetzen je Wert, Teil, Weg und Anbieter und der Migration von `claudeSafeMode` nach `safe-mode` von `claude.chat` und `claude.sealed-review` (`src/main/cli-calls/overrides.ts`); die gespeicherten Abweichungen wirken lazy über `StoredOverrides` auf jeden Start (Claude, Codex, agy, Kontingent), Probe-Wege ohne Abweichungen. `flag-unknown` prüft Claude über eine eigene `--help`-Probe im Startdienst (Terminal nur mit gemerkter Hilfe), Codex und agy über die Proben aus 04/05. Vertrag `cliCalls.*` nur `window`, Route `src/main/ipc/routes/cli-calls.ts`, Test je Art der Verbindung. Gründe des Startdiensts sind Gründe des Turns und `FailureKind`, mit Wort an Autopilot-Ursache und Inbox-Zustellung. Der bestehende Schalter `ProviderClaudeSafeMode.vue` liest und schreibt jetzt `safe-mode` über `cliCalls.*` statt `claudeSafeMode`; sonst keine Oberfläche (10).
- 2026-12-22 (Interview, Orchestrator): Entscheidung Q29 in der Spec; Nachtrag als offenes Kriterium. Q28 (Modus auf `--bg` fest) in 29.
- 2026-12-22 (Umsetzung, Writer): Nachtrag Q29 in `974dafc91`: Eintrag `safe-mode` (Richtlinie, Vorgabe aus, vor `--setting-sources`) auch in `claude.probe` und `claude.quota` (`src/shared/cli-calls/claude-runs.ts`); die Wege stehen einmal in `CLAUDE_SAFE_MODE_PATHS` (`src/shared/cli-calls/safe-mode.ts`), daraus Migration von `claudeSafeMode` und der eine Schalter `ProviderClaudeSafeMode.vue` (alle vier zugleich, aus setzt alle zurück). Proben und Kontingent liefen schon über den Startdienst mit gespeicherten Abweichungen; die `--help`-Probe für `flag-unknown` im Startdienst nimmt jetzt auch die Abweichungen von `claude.probe`. Aufzeichnungen: `claude-probe/version-hilfe-abgesichert.json` geändert, neu `claude-probe/anmeldung-abgesichert.json` und `claude-quota/abfrage-abgesichert.json`; übrige unverändert. Gegen Claude Code 2.1.354 geprüft: `auth status --json` und die Kontingentabfrage nehmen `--safe-mode` an und liefern dieselben Schlüssel wie ohne. `docs/breaking-changes.md` nachgezogen. `MINIMAP_TEST_WORKERS=4 npm run check:fast -- f9f5a6438` grün (Exit 0), `npm run quality:change -- --base f9f5a6438` ohne Befund.
- 2026-12-22 (Fixer, Review PR #315): Nachträge oben umgesetzt (Aliase und Tabellen, Gründe als Wort, Proben mit Abweichungen, `terminalHelp`, Q49); Gründe einmal aus `CLI_CALL_REASONS` (`CLI_CALL_STOPS`). Offen: `too-large` der Antwort an Hintergrund-Sessions (Q25) erreicht den Lauf der Autopilot-Frage nicht als Wort (`ipc/plugins/inbox/resume.ts` gibt nur `false`). Kriterien offen bis CI grün.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in 1bda1d834, a81644f59, cc7a35676, 2f9fa4014, 251b4030a, 78d72d7fb, 974dafc91, 972d1f02f; dazu 8d6a60964, 3e8a3bbc2, 4f64f68eb, c982382d3, 360ee1d43, 7370b9571, 6f0244c83. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 12 von 13; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Offen: Kriterium 11: Proben und `terminalHelp` belegt (probe-overrides.test.ts, terminal-help.test.ts, Aufzeichnung version-hilfe-abgesichert); die Prüfung von `antigravity.quota` gegen `agy --help` steht nur im Code (`adapters/quota/index.ts`), kein Test prüft `flag-unknown` beim agy-Kontingent.
  - Von Hand prüfen: gespeichertes Zusatzargument auf `antigravity.quota`, das `agy` nicht kennt; Q25 `too-large` erreicht den Fragelauf des Autopiloten nicht (bekannt, offen); die Prüfung der CLI im Autopiloten übergeht einen gewählten Claude-Pfad (bekannt, offen).

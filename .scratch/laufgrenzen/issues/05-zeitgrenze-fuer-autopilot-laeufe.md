---
stage: verify
---

# 05: Zeitgrenze für Autopilot-Läufe

**What to build:** Der Autopilot stoppt einen Lauf auf *läuft*, der länger als die eingestellte Zeit dauert (ab Werk 120 Minuten), schreibt `limit-stopped` mit `limit: 'time'` in den Verlauf und hält nach 3 Grenzstopps in Folge an.

**Type:** task

**Status:** ready-for-agent

[Spec](../spec.md) · [01](01-grenzen-je-ebene.md) (Entscheidungen des Nutzers vom 2026-12-19, Antwort mit Quellen im Code) · [03](03-laufende-zaehlen.md) · [always-on-agents](../../always-on-agents/spec.md)

Die Entscheidungen stehen unter „Entscheidungen des Nutzers“ in [01](01-grenzen-je-ebene.md). Die Zählung EXP-01 entfällt (Triage vom 2026-12-20); das Messen übernimmt das Zählprotokoll [04](04-zaehlprotokoll.md) nach diesem Ticket. Ändert die Messung die 120 Minuten, ist das ein Wert, keine Umbauarbeit.

## Abnahmekriterien

- [x] `limit-stopped` steht in `RUN_OUTCOMES` (`src/shared/autopilot/runs.ts`) und in der Valibot-Picklist des Verlaufs; der Lauf trägt die Art der Grenze als `limit` (`time`). Katalog `status.autopilotRun`: DE „an Grenze gestoppt“, EN „stopped at limit“, die Art als Zusatz in beiden Katalogen (`src/shared/i18n/de/status.ts`, `…/en/status.ts`). Ein Verlauf ohne `limit` bleibt lesbar.
  - Prüfung: standard · Unit-Test des Schemas, auch mit altem Verlauf · manual
  - Beleg: test · `run-limit.test.ts`, auch alter Verlauf; CI grün, Lauf 51337730037 · 126997e51
- [x] Der Wächter setzt eine Frist je Lauf, Wanduhr ab `start`, und stoppt bei Ablauf einen Lauf auf *läuft* mit `stopRunning` innerhalb der Lesung. Ein Lauf auf *braucht dich* wird nie gestoppt. Nach gelungenem Stopp steht `limit-stopped` mit `limit: 'time'` und `end` im Verlauf, bevor die nächste Lesung beginnt, und der Lauf wird nie zu `stuck`. Ein `claude attach` von außen (jemand sieht zu) erkennt der Wächter in v1 nicht: Der Lauf wird trotzdem gestoppt; so steht es in der [Spec](../spec.md) unter „Tickets“ bei 05.
  - Prüfung: review · Unit-Test mit Fake-Uhr und Fake-CLI, auch *braucht dich* · manual
  - Beleg: test · `watcher-time-limit.test.ts`, `watcher-time-limit-clock.test.ts`, `run-clock.test.ts`; Arbeitszeit statt Wanduhr nach der Entscheidung vom 23.12.; CI grün, Lauf 51337730037 · 126997e51
- [x] Ein gescheiterter Stopp schreibt kein Ergebniswort. Der Lauf bleibt offen, der Dialog zeigt „Grenze erreicht · Stopp gescheitert“ mit Grund (`busy`, `elsewhere`, `cli-failed`), und es gibt keinen automatischen neuen Versuch. Der Wächter merkt sich den gescheiterten Stopp neben dem Verlauf.
  - Prüfung: review · Unit-Test je Grund, kein zweiter Aufruf ohne Klick · manual
  - Beleg: test · `watcher-time-limit.test.ts` je Grund, kein zweiter Aufruf; CI grün, Lauf 51337730037 · 126997e51
- [x] Die Zeitgrenze ist ab Werk an mit 120 Minuten, im Dialog änderbar und gilt mit „Übernehmen“ (Q31). Sie gilt für den Autopilot allein; es gibt keine Grenze für Turns, Kosten oder Kontext.
  - Prüfung: standard · Komponententest: Vorgabe, Änderung, Übernehmen · manual
  - Beleg: test · Komponententests der Einstellungsseite, dazu in der Live-App gesehen; angepasst: sofort gespeichert, nicht abschaltbar; CI grün, Lauf 51337730037 · 126997e51
- [x] Nach 3 Läufen in Folge mit `limit-stopped` hält der Autopilot an („angehalten · 3 Läufe an Grenze gestoppt“), wie nach 3 gescheiterten Starts (Q14). Ein anderes Ergebnis dazwischen setzt den Zähler zurück; ein Klick nimmt den Betrieb wieder auf.
  - Prüfung: review · Unit-Test des Schutzschalters mit Zähler und Rücksetzen · manual
  - Beleg: test · `watcher-time-limit.test.ts`: drei in Folge, Rücksetzen, Fortsetzen; CI grün, Lauf 51337730037 · 126997e51
- [x] Das Ticket im Worktree bekommt die Zeile `**An Grenze gestoppt:** Zeit, <n> Minuten` in den Kommentaren (wie `**Check rot:**`). Es gibt keinen Neustart ohne Klick; Unterhaltung und Worktree bleiben. Die Warteschlange zeigt das Ticket unter „Hängengeblieben“ (Worktree ohne lebende Session, Q13), der Verlauf mit eigenem Wort. `lateReview` gilt auch für `limit-stopped` (`src/shared/autopilot/runs.ts` `lateReview`): Bringt die Session das Ticket nach „Erneut starten“ doch in die Prüfung, wird der Lauf *in Prüfung*; das Feld `limit` bleibt am Lauf, damit die Zählung den Grenzstopp weiter sieht.
  - Prüfung: review · E2E-Journey im Autopilot-Job mit Fake-Session; Unit-Test von `lateReview` mit `limit-stopped`, `limit` bleibt · manual
  - Beleg: test · E2E-Journey in `tickets-ohne-klick-starten.e2e.mjs`, Unit-Test von `lateReview`; CI grün, Lauf 51337730037 · 126997e51
- [x] *an Grenze gestoppt* steht in Rot wie die Fehlerwörter (Q34), die Warteschlange zeigt es unter „Hängengeblieben“ mit Grund „an Grenze gestoppt · Zeit“, Verlauf und Zählung führen es getrennt von *hängengeblieben* (entschieden in der Triage vom 2026-12-20). Der Status steht immer auch als Wort da.
  - Prüfung: critical · Nutzer sieht Farbe und Ort an der laufenden App · manual
  - Beleg: manual · Nutzer hat Farbe und Ort in der Live-App angesehen und bestätigt, 2026-12-23 · c05a19059
- [x] Ohne offenes Fenster greift keine Grenze (Q10, Q27). Bei der nächsten Lesung stoppt der Wächter einen Lauf über der Grenze; `end` ist dann der Zeitpunkt der Beobachtung.
  - Prüfung: standard · Unit-Test mit Fake-Uhr: Lesung nach Ablauf · manual
  - Beleg: test · `watcher-time-limit.test.ts`: Stopp bei der nächsten Lesung; CI grün, Lauf 51337730037 · 126997e51

## Comments

- 2026-12-19: Der Autopilot startet heute nur `claude --bg`; Ollama steht nicht in `AGENT_PROVIDER_IDS` (G29 in [ollama-integration](../../ollama-integration/spec.md)). Offen: Kommt [ollama-integration/14](../../ollama-integration/issues/14-inbox-und-autopilot.md), stoppt die Zeitgrenze einen Ollama-Lauf dann über das Unterbrechen nach G16 (`src/main/adapters/ollama/conversation.ts:209`) statt über `claude stop`, und wie verhält sie sich zur Schrittgrenze G27 (`run.ts:27`)? Für dieses Ticket ändert das nichts.
- 2026-12-20, Triage: `ready-for-agent`. Entschieden: (1) `lateReview` gilt auch für `limit-stopped`; das Feld `limit` bleibt, damit die Zählung den Grenzstopp sieht (Kriterium 6). (2) Ein `claude attach` von außen wird in v1 nicht beachtet, der Lauf wird trotzdem gestoppt; vermerkt in der Spec (Kriterium 2). (3) Farbe und Ort wie vorgeschlagen: Rot, unter „Hängengeblieben“ mit Grund „an Grenze gestoppt · Zeit“; Kriterium 7 bleibt eine Prüfung an der laufenden App. EXP-01 entfällt, das Messen übernimmt [04](04-zaehlprotokoll.md).
- 2026-12-23, vor dem Bau: Das Ticket an den heutigen Code angepasst (dem Nutzer vorgelegt, ohne Einwand):
  - Die Einstellung steht auf der Einstellungsseite des Autopiloten und speichert wie die übrigen sofort; ein „Übernehmen“ gibt es dort nicht mehr (app-rahmen/89). Kriterium 4 gilt sinngemäß.
  - Die Grenze ist änderbar, aber nicht abschaltbar.
  - `lateReview` greift, wenn dieselbe Session wieder geweckt wird. „Erneut starten“ legt einen neuen Lauf an, der alte bleibt als Grenzstopp stehen.
  - Nach einem Grenzstopp startet der Autopilot das Ticket nie von selbst neu, auch wenn es noch in der Auslöserspalte steht.
  - Ein gescheiterter Stopp bleibt offen unter „In Arbeit“, mit Wort und Grund. Greift der Stopp bei einem anderen Anbieter (Gemini) nicht, steht das ebenso da.
- 2026-12-23: Gebaut in Welle 2, Prüfung am Ende. Commits 5b1efd52d, ae1bc804d, ea9865891, 8c3b82336. Auswahl 30 bis 480 Minuten auf der Einstellungsseite, CLI `--time-limit`. Nur der Prozess, der den Ordner hält, stoppt. Ist der Autopilot aus und kein Dialog offen, wird nicht gelesen und nichts gestoppt. Offen: E2E-Journey lief noch nie (CI), Kriterium 7 an der laufenden App.
- 2026-12-23, Entscheidungen des Nutzers nach dem Review:
  - Wartezeit zählt nicht: Nur Arbeitszeit läuft gegen die Grenze. Wartet der Lauf auf die Person oder auf eine Entscheidung, steht die Uhr, danach bleibt der Rest. Ersetzt „Wanduhr ab `start`“ in Kriterium 2.
  - Die Grenze gilt auch bei ausgeschaltetem Autopilot und geschlossenem Dialog, solange ein Lauf arbeitet und ein Fenster mit dem Projekt offen ist. „Aus“ heißt: keine neuen Starts.
- 2026-12-23, Befunde des Reviews umgesetzt:
  - Die Arbeitszeit steht als `clock` am Lauf. Eine freie Session arbeitet nicht, ihre Uhr steht. Ohne offenes Fenster zählt die Spanne ganz, wenn die Session davor und danach arbeitet; wartet sie danach, nur bis zu ihrer letzten Aktivität. Ein alter offener Lauf ohne `clock` behält bei der ersten Lesung mindestens die halbe Grenze.
  - Ausgeschaltet liest der Wächter weiter, solange ein Lauf offen ist, und nimmt die Sperre nur für den Stopp.
  - Vor jedem Stopp wird frisch gelesen. Ein begonnener Stopp steht in `autopilot.json` (`stopping`), bis der Verlauf ihn kennt.
  - „Erneut starten“ setzt nach einem Grenzstopp auch mit offenen Änderungen im Worktree fort. Ohne Grenzstopp lehnt es bei offenen Änderungen weiter ab, bei auseinandergelaufenem Branch immer, jetzt mit diesem Wort statt „Status unbekannt“.
  - Offen: Schläft der Rechner, während ein Lauf arbeitet, zählt die Schlafzeit mit. Die E2E-Journey ist angepasst und lief noch nicht.
- 2026-12-23, Entscheidung des Nutzers: Auch hängengebliebene Läufe ohne Grenzstopp startet „Erneut starten“ per Klick, wenn im Worktree Änderungen offen sind. Verworfen oder committet wird dabei nichts. Abgelehnt wird weiter bei auseinandergelaufenem Branch und neben einer arbeitenden Session. Mit offenen Änderungen spult Minimap den Worktree nicht vor: Der Agent arbeitet dann auf dem Stand, den der Worktree hat.
- 2026-12-23, letzte Befunde des Reviews: Die Grenze gilt auch, wenn die Lesung an der Frist scheitert oder der Inkrementplan fehlt (nach 1 Minute neu), und nach einer zurückgestellten Uhr. Ein Lauf ohne Ticket im Board endet als *hängengeblieben*, sobald seine Session beendet oder fort ist. Offene Läufe fallen nicht aus dem Verlauf. Nach dem Schließen des Fensters stoppt eine laufende Lesung nichts mehr; die Zeile im Ticket steht nur einmal. Tests vorher rot (13), danach grün. Commits cdfea3923, 1fb43ff7a.
- 2026-12-23, Prüfstand: CI grün, Lauf 51337730037 auf 126997e51. In der Live-App gesehen (Beispielordner, Autopilot aus): „Hängengeblieben“ mit „an Grenze gestoppt · Zeit“ in Rot, Worktree und „Erneut starten“; Einstellung „Zeitgrenze je Lauf“ mit 120 Minuten. Offen ist nur das kritische Kriterium 7: Farbe und Ort sieht der Nutzer selbst an. Schläft der Rechner während der Arbeit, zählt diese Zeit mit.
- 2026-12-23, Prüfung durch den Nutzer: Kriterium 7 bestätigt. Beispielordner mit zwei erfundenen Läufen, Autopilot aus: „an Grenze gestoppt · Zeit“ in Rot unter „Hängengeblieben“, darunter „hängengeblieben“ in Grau; auch „Letzte Läufe“ führt beide getrennt. In die Prüfspalte.
- 2026-12-24, Abgleich mit `main` (40fb0ec4e): Seit agent-inbox/13 kann ein Lauf auf eine Antwort in der Inbox warten. Diese Wartezeit zählt nicht gegen die Grenze, und ein Lauf mit offener Frage wird nicht gestoppt; Tests in `watcher-time-limit.test.ts`. Verschwindet das Ticket vom Board, bleibt der Lauf offen, solange eine Frage wartet oder seine Session gerade fortgesetzt wurde; Tests in `questions.test.ts`.
- 2026-12-24, Abgleich mit `main` nach #267 (mehrere-konten): Zeitgrenze und Warten auf das Limit des Kontos gelten nebeneinander; ein arbeitender Lauf wird auch dann an der Zeitgrenze gestoppt. „Fortsetzen“ setzt beide zurück. Die Tests heißen jetzt `watcher-time-limit.test.ts` und `watcher-time-limit-clock.test.ts`, weil `main` `watcher-limit.test.ts` für das Kontolimit nutzt. „Erneut starten“ steht rein in `src/shared/autopilot/retry.ts`.

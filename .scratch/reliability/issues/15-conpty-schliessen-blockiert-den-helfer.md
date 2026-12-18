---
stage: verify
---
# 15: Das Schließen eines Terminals hält unter Windows alle Terminals an

**Früher:** `technik/204`

**What to build:** Unter Windows blockiert das Beenden eines Terminals den gemeinsamen PTY-Helfer, bis das Programm im Terminal auf das Schließen der Konsole reagiert hat. Solange stehen alle Terminals der App: keine Ausgabe, keine Eingabe, kein neues Terminal. Ruhig dauert das rund 80 ms je Terminal, unter Last 1,8 s; schließt die App viele auf einmal, steht alles bis zu 30 s.

**Type:** bug

**Status:** ready-for-agent

## Kontext

Gemessen am 14. Dezember 2026 (Windows 11, 22 Kerne, paralleler E2E-Lauf mit fünf Apps, daneben ein weiterer E2E-Lauf), mit Proben im Helfer (`win32/process.ts`, Verzug der Ereignisschleife und jede Anfrage über 200 ms) und im Hauptprozess, danach entfernt:

- Jede Anfrage `kill` hielt den Helfer 1,75 bis 1,98 s an (76 von 76 langsamen Anfragen waren `kill`), andere Anfragen nie. Der Hauptprozess stand nie länger als 1 s.
- `05c` (Messung mit zwanzig Kacheln): 17 `kill` nacheinander, der Helfer stand rund 30 s; die Messung scheiterte.
- `16-popup-ziehen` › „teilt zwei Sessions …“: drei `kill` in 8 s, die getippte Taste kam nach über 10 s an (Zeile 157).
- testing/40: zehn Anhänge endeten alle im selben Augenblick 19 s nach der Bitte; dieselbe Ursache.
- `28-shell-oeffnen` › „misst die Ausgabe einer Shell unter Last“ wartet auf das erste Prompt (Zeile 105); vermutlich dieselbe Ursache, in diesem Messlauf bestand er.

Ursache: Mit dem mitgelieferten `conpty.dll` ruft node-pty 1.2.0-beta.19 in `WindowsPtyAgent.kill` synchron `ConptyClosePseudoConsole` auf (`src/win/conpty.cc`, `PtyKill`). Das kehrt erst zurück, wenn die Programme in der Konsole auf `CTRL_CLOSE` reagiert haben. Ein Helfer für alle Terminals (ADR 0008) heißt: jedes solche Warten trifft alle.

## Wege

- **Mehrere Helfer** (ADR 0008 nennt das als Mittelweg „ohne gemessenen Grund“; den gibt es jetzt): mildert, hebt nicht auf. Mehr Speicher je Helfer (rund 40 MB).
- **Erst den Baum beenden, dann schließen:** `ClosePseudoConsole` kehrt sofort zurück, wenn kein Programm mehr an der Konsole hängt. Nimmt aber die Sekunde zum Aufräumen aus ADR 0018 (Shells und `claude attach`).
- **Schließen in einem eigenen Faden:** braucht eine Änderung an node-pty (in ADR 0018 verworfen) oder ein eigenes Addon, das die Konsole schließt.

Entscheidung beim Nutzer; danach ADR 0008 oder 0018 nachtragen.

## Abnahmekriterien

- [x] Weg entschieden und als Nachtrag in der ADR festgehalten.
- [x] Beim Schließen eines Terminals laufen die anderen weiter (Unit- oder PTY-Test, der das Anhalten misst). Entfallen: Mit dem mitgelieferten ConPTY steht nichts an, das ein Test messen könnte (siehe Kommentar vom 14. Dezember, zweiter Nachtrag).
- [x] Drei parallele E2E-Läufe ohne `16-popup-ziehen`, `28-shell-oeffnen` und die Messung in `05c` unter „unter Last gescheitert“.

## Comments

**2026-12-14 (Orchestrator):** Weg „mehrere Helfer“ nach Entscheidung des Nutzers umgesetzt.

- `win32/pty.ts`: bis zu drei Helfer (`HELPER_COUNT`), der erste mit der App, die weiteren bei Bedarf; ein neues Terminal geht zum Helfer mit den wenigsten Terminals (`leastBusySlot`). Offene Fragen nach Prozessen gehören zu ihrem Helfer; ein Absturz beantwortet nur seine. Herunterfahren beendet alle.
- `helper-restarts.ts`: Der erste Start jedes Platzes ist kein Neustart; sonst hätten zwei weitere Helfer schon zwei der fünf Neustarts verbraucht. Die Sperre gilt für alle zusammen.
- Tests: `pty.pool.test.ts` (8 Fälle: Wahl, Start bei Bedarf, Absturz nur eines Helfers, Fragen, Neustartbudget, Sperre, Herunterfahren). Bestehende Tests und die Konformität (`conformance.win32*.ts`, `tests/pty/windows-main.ts`) laufen mit einem Helfer, denn sie prüfen den Vertrag je Helfer. `npm run test:pty` 58 bestanden.
- E2E: `host.process.kill` beendet jetzt jeden Hilfsprozess des Namens; terminal/70 (`07`) beendet damit alle Helfer und prüft weiter, dass alle Kacheln von selbst wieder anhängen, mit einem Hinweis.
- ADR 0008 Nachtrag, `GLOSSARY.md` (PTY-Helfer), `docs/user-flows.md`, `docs/electron-testing.md`.

Gemessen, vier parallele Läufe mit drei Helfern: Die Messung in `05c` (17 Schließen nacheinander) scheiterte in keinem mehr (vorher in zwei von drei). Ein Lauf ganz ohne Wiederholen. `16-popup-ziehen` und `28-shell-oeffnen` scheiterten weiter in drei von vier Läufen, an denselben Zeilen, beide früh im Teil. Eine Probe im Helfer sah in deren Fenstern nur zwei Schließen zu 1,6 und 1,8 s, schrieb aber nur aus drei Helfern statt aus allen Apps (die E2E-Apps haben wohl ein eigenes TEMP); ob dort noch das Schließen bremst, ist offen. Drittes Kriterium offen.

**2026-12-14, Nachtrag (Orchestrator):** Die Ursache für `16` und `28` war nicht das Schließen. Eine Probe in jedem Helfer zeigte: In `16` kam der Tastendruck nie im Helfer an, in `28` startete die Shell nicht („Cannot launch conpty“ dreimal, dann Neustart des Helfers). Der Fall „läuft ohne mitgeliefertes ConPTY …“ (Feinschliff 21) in `tests/e2e/real/start.e2e.mjs` benannte `OpenConsole.exe` unter `node_modules` um. Die Datei teilen alle parallel laufenden Apps und, über die Junction, auch andere Arbeitskopien: Wer in diesen Sekunden ein Terminal öffnete, scheiterte oder lief mit dem eingebauten ConPTY weiter.

- Der Fall benennt nichts mehr um. Der E2E-Bau setzt `import.meta.env.MINIMAP_E2E_SEAMS` (`tests/e2e/build/electron.vite.config.ts`), und nur dort übersieht der Helfer `OpenConsole.exe`, wenn die App mit `MINIMAP_E2E_HIDE_CONPTY=1` startet (`win32/process.ts`). Der ausgelieferte Bau kennt den Schalter nicht.
- Gemessen: drei parallele Läufe nacheinander ganz grün, ohne einen wiederholten Fall, 336, 337 und 344 s (vorher 390 bis 470 s mit Wiederholungen). „Cannot launch conpty“ kam nicht mehr vor; „Mitgeliefertes ConPTY fehlt“ nur noch im Fall selbst. `npm run check` grün, `quality:change` ohne neue Befunde.
- Die drei Helfer bleiben: Das Schließen blockiert gemessen 1,6 bis 1,9 s unter Last, und die Messung in `05c` scheitert mit ihnen nicht mehr. Kriterium 2 bleibt offen: Die Terminals desselben Helfers stehen weiter, und ein Test, der das Anhalten misst, fehlt.

**2026-12-14, zweiter Nachtrag (Orchestrator):** Die drei Helfer sind auf Entscheidung des Nutzers wieder entfernt; es bleibt ein Helfer. Grund: Das lange Schließen gehörte zum eingebauten ConPTY von Windows, nicht zum mitgelieferten.

- Die Probe vom parallelen Lauf zeigte Schließen über 1 s nur in den Apps, deren Helfer während der Umbenennung (Feinschliff 21) sein erstes Terminal öffnete und darum für immer das eingebaute ConPTY nahm. In den anderen Apps: 0 von 278 in zwei Läufen.
- Mit dem mitgelieferten ConPTY dauerte das Schließen im PTY-Test rund 40 ms, auch mit einem Programm, das das Schließen ignoriert, mit einer Flut an Ausgabe und unter erzeugter Last (zwei rechnende Prozesse je Kern). Ein Test, der ein Anhalten misst, hätte nichts zu messen; er ist nicht eingecheckt.
- Kriterium 1: Weg entschieden (ein Helfer, Ursache behoben), Nachtrag in ADR 0008. Kriterium 2 entfällt. Kriterium 3: drei parallele Läufe ganz grün, ohne Wiederholen.
- Zurückgenommen: `HELPER_COUNT`, `leastBusySlot`, das Budget je Platz, `pty.pool.test.ts`, `host.process.kill` für alle Helfer und die Änderungen an Glossar und Doku. Was die Ursache behebt, bleibt (`MINIMAP_E2E_HIDE_CONPTY` nur im E2E-Bau).


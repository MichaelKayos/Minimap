# 94: Eingabezeile eines Terminals erkennen: Daten je Anbieter, mit Codex und Gemini

**What to build:** Minimap erkennt die leere Eingabezeile und einen eingefügten Auftrag für jeden Anbieter aus Daten, nicht nur für Claude Code.

**Type:** task

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 92, 194, 205

**Anforderungen:** A8, A24

Heute kennt der Kern nur die Eingabe von Claude Code (`src/shared/rename/prompt-screen.ts`); die zweite Prüfung von Schritt 11 nennt das als offenen Punkt ([Bericht](../../architecture/research/einordnung/l-zweite-pruefung-http-remote-control.md), P2-6). Die Aufnahmen brauchen die CLIs von Codex und Gemini auf dem Rechner; fehlt eine, bleibt ihr Anbieter beim geschlossenen Grund, und das Ticket sagt das unter `## Comments`.

## Abnahmekriterien

- [ ] Die Erkennung (`src/shared/rename/prompt-screen.ts`) liest ihre Muster aus Daten je Anbieter; für Claude Code ändert sich nichts. Zu den Daten je Anbieter gehören die Anfänge, mit denen der Anbieter eine Eingabe als Befehl liest und die ein automatischer Auftrag deshalb nicht haben darf (für Claude Code `!`, `/` und `#`, heute fest in `src/main/remote-control/terminal.ts`; agenten-zugriff/60, Kriterium 3).
  - Prüfung: standard · Die bestehenden Tests laufen unverändert; Test: Die Anfänge für Claude Code kommen aus den Daten · manual
- [ ] Für Codex und Gemini gibt es Muster, belegt durch aufgenommene Bildschirme unter `fixtures/`: leere Eingabe, Eingabe mit Text, laufender Zug.
  - Prüfung: review · Test je Aufnahme und Anbieter · manual
- [ ] Jeder Weg, der einen Auftrag in ein Terminal tippt, nutzt die Muster des Anbieters der Session. Für einen Anbieter ohne Muster antwortet er mit einem geschlossenen Grund und tippt nichts.
  - Prüfung: critical · Test je Anbieter: mit Muster getippt, ohne Muster Grund und kein Schreiben ins PTY · manual
- [ ] Ein neuer Anbieter braucht einen Eintrag in den Daten und seine Aufnahmen, keinen Code; ein Rezept unter `docs/howto/` nennt die Schritte.
  - Prüfung: standard · Rezept; Test: Ein Anbieter nur aus Daten wird erkannt · manual

## Comments

- 2026-12-25, Bau (Agent), Stand der Aufnahmen: Weder `fixtures/` noch `.scratch/` enthalten einen Bildschirm der interaktiven CLI von Codex oder Gemini (nur Aufrufe, Protokolle des App Servers und Bilder der Oberfläche von Minimap), und auf dem Rechner des Baus fehlen beide CLIs. Codex und Gemini bleiben darum beim geschlossenen Grund; Kriterium 2 ist offen. Aufnehmen: `scripts/fixtures/record-prompt-screen.mjs` nach `docs/howto/eingabe-eines-anbieters.md`.
- Die Daten stehen in `src/shared/rename/prompt-patterns.ts`, gelesen über `promptReaderOf` in `prompt-screen.ts`. Der Grund je Weg: Workflow `fail` (bisher: Nachfrage, Warten, dann `unknown`), Studio `unsupported-session`, Remote Control `unsuited`. Tasten und Text vom Handy gehen für jeden Anbieter weiter.
- Codex läuft im Terminal als Shell ohne Session; auch mit Muster erreicht es dort keiner dieser Wege. Unverändert Claude Code: `/rename` und die Prüfung in `session-input.ts`, ob ein Entwurf des Nutzers noch steht (sie tippt nichts).
- Offen, Frage an den Nutzer: Workflows sperren für Claude Code weiter nur `!` und `/` am Anfang (`src/shared/prompts/guards.ts`), nicht `#`. Mit der Liste aus den Daten würde ein Auftrag abgewiesen, der mit einer Markdown-Überschrift beginnt und heute durchgeht.
- 2026-12-25, Behebung der Befunde TERMINAL-1 bis 5 (`.scratch/architecture/reviews/auftrag-ins-terminal.md`; E205, E251). Jeder zuerst rot nachgestellt, TERMINAL-4 durch eine Probe, TERMINAL-5 durch die Typprüfung:
  - **TERMINAL-1:** Prüfnotizen und Fragen zu einem Dokument gehen nur in eine Session, deren Anbieter ein Muster hat und deren Bildschirm eine leere Eingabe zeigt. Ohne Muster ist sie kein Ziel. Steht dort ein Entwurf oder eine Rückfrage, fügt Minimap nichts ein und meldet `notEmpty` („Die Eingabe im Terminal ist nicht leer.“). Bei Claude Code mit leerer Eingabe wird weiter eingefügt, ohne Enter. Belegt in `TerminalPane.input.test.ts` und `use-review-handoff.node.test.ts`. Grenze: Die Oberfläche kennt den Namen nicht, den die Liste der CLI nennt, und prüft darum nur die leere Eingabe, nicht, zu welcher Session sie gehört.
  - **TERMINAL-2:** Das Studio tippt nur noch in eine Session, die `isFree` ist, also auch am Ort `listedAs`. Der Workflow lehnt die Anfänge aus den Daten ab, zusätzlich zur festen Sperre für `!` und `/`. `#` bleibt dort für Claude Code frei (`workflowStarts`); die offene Frage oben ist damit entschieden. Belegt in `handoff-queue.test.ts` und `workflow-existing-session.test.ts`.
  - **TERMINAL-3:** Das Aufnahmeskript beendet auch bei Strg+] im Kitty-Protokoll (`CSI 93 ; 5 u`, mit Ereignistyp). Belegt in `record-prompt-screen.test.ts`; mit der echten CLI von Codex nicht geprüft.
  - **TERMINAL-4:** Die vier Testdateien nehmen für einen Anbieter ohne Muster die Kennung `unbekannt`. Mit probeweise ergänzten Einträgen für Codex und Gemini bleiben sie grün.
  - **TERMINAL-5:** `deliverPrompt` verlangt den Leser; ohne ihn scheitert die Typprüfung. Je ein Test für Workflow und Remote Control tippt mit dem Muster eines Anbieters nur aus Daten.
- 2026-12-25, alle Wege, die Text in ein Terminal bringen, am Code durchgesehen. Aufträge: Workflow, Studio und Remote Control (`send`) sowie Prüfnotizen und Fragen, alle nach dem Muster des Anbieters. Keine Aufträge: `/rename` (Befehl, nur Claude Code, prüft die leere Eingabe), „In Session einfügen“ und das Ziehen von Dateien (nur Verweise auf Dateien und Zeilen), Zwischenablage, vorab Getipptes, Tasten und Text vom Handy (Eingabe des Menschen). Eine neue Session bekommt ihren Auftrag als Argument des Programms, nicht getippt. Eine E2E-Reise für das Einfügen von Prüfnotizen in eine laufende Session gibt es nicht.
- 2026-12-25, Nachbefunde TERMINAL-N1 bis N3 behoben: `docs/markdown-vergleich.md` und `docs/breaking-changes.md` nennen die leere Eingabe und den Wegfall von Anbietern ohne Muster; der Hinweis im Dialog nennt Claude Code; die Meldung `notEmpty` gilt auch für Rückfrage und Menü und sagt, was zu tun ist.
- 2026-12-25, Behebung der Befunde REL-36 und REL-39 bis REL-43 der Freigabe-Prüfung. Jeder am heutigen Stand bestätigt und durch einen Test zuerst rot nachgestellt:
  - **REL-36, REL-39:** Ein Workflow an eine Terminal-Session ohne erkannte Eingabe scheitert weiter sofort und ohne Versand, nennt jetzt aber den Grund `unsupported-session` im Laufjournal (`blockedBy` am Prüfpunkt `fail`), im Lauf und im Bericht. „Bei Fehler“ und die Ereignisse des Laufs bleiben, wie sie waren. Der Beleg sagt „Nichts gesendet“ statt „Ausgang offen“. Der Inspektor sperrt solche Sessions und nennt den Grund dahinter; Chats bleiben wählbar. Alte Läufe lesen sich weiter; für ältere Fassungen siehe `docs/breaking-changes.md`. Belegt in `workflow-existing-session.test.ts`, `interactive/execute.test.ts`, `monitor/events.test.ts`, `RunMonitor.test.ts`, `RunEvidence.test.ts` und `WorkflowSession.test.ts`. Unverändert: Belegt ein anderer Auftrag den Ordner, steht zuerst dieser Grund da.
  - **REL-40:** Die Zeile zum letzten Auftrag im Studio nennt, warum „Senden“, „Zurückhalten“ oder „Verwerfen“ nicht ging, nur an dem Auftrag, den es betrifft. `unsupported-session` hat auch in der Vorschau seinen eigenen Satz. Belegt in `StudioHandoffStrip.test.ts` und `StudioHandoffPreview.test.ts`.
  - **REL-41:** Ob das Handy `#` am Anfang nimmt, entscheidet agenten-zugriff/60, Kriterium 3 (`!`, `/` und `#` werden abgewiesen); das bleibt. Neu ist der Grund `command` mit einem Satz, der das erste Zeichen nennt statt zum Warten zu raten. Belegt in `remote-control/terminal.test.ts`, `sessions.node.test.ts` und `PhoneApp.test.ts`.
  - **REL-42:** Das Aufnahmeskript kennt `--help`; ein falscher Schalter, ein fehlendes Programm und eine schon vorhandene Aufnahme enden mit einem Satz und Exit 2. Belegt in `record-prompt-screen.test.ts`.
  - **REL-43:** „Session zuordnen“ schließt sich beim Verschwinden über `returnFocus` von `ModalDialog.vue`, damit der Browser den Fokus zurückgibt. Der Test belegt das Schließen des Dialogs; dass Chrome dabei den Fokus an den Knopf zurückgibt und ohne Schließen an `BODY` verliert, zeigte eine kleine Probeseite. In der laufenden App ist es nicht geprüft, auch nicht für den Weg über das Menü eines Prototyps.
- 2026-12-25, Behebung von STUDIO-1 (`.scratch/architecture/reviews/rel-tueren-terminal.md`): Der Grund in der Zeile zum letzten Auftrag gilt nur, solange der Auftrag in dem Zustand ist, in dem er entstand. Geht der Auftrag beim „Zurückhalten“ gerade hinaus, steht dort „Gesendet“ ohne „Nicht mehr da“, gleich ob der Stand oder die Antwort zuerst kommt; ebenso, wenn er bei „Fortsetzen und senden“ schon beim Fortsetzen hinausgeht. Kommt die Antwort zuerst, steht der Grund bis zum neuen Stand noch da. Echte Gründe bleiben, auch „Nicht gespeichert“, wenn der Auftrag durch das Scheitern zurückgehalten ist. Belegt in `StudioHandoffStrip.test.ts` (die drei Fälle zuerst rot); in der laufenden App nicht geprüft.

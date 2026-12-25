# Befunde: Auftrag in jedes Terminal (sessions/94)

Geprüft und gegengeprüft am 25. Dezember 2026 durch die Review-Sitzung. Merge `83dc0f4d7`, Branch `pr-369/stand`. Ein P1. **Behebung:** TERMINAL-1 bis 5 behoben mit `48a4d9c1e` (gemergt `3f5019993`), nachgeprüft und gegengeprüft. Nicht geprüft: echte CLIs, Windows. Neu sind TERMINAL-N1 bis N3 (P2). W- und A-Nummern im Text sind die Nummern der beiden Prüfer (Wächter, Angreifer).

**Kriterien:** 3 ist verfehlt (TERMINAL-1), für Workflow, Studio und Remote Control aber erfüllt und getestet. 2 (Aufnahmen von Codex und Gemini) ist offen; das Ticket nennt den Grund, die CLIs fehlen.

## TERMINAL-1. P1 · Die Review-Weitergabe tippt einen Auftrag in jedes Terminal, ohne Muster und ohne Grund für Anbieter ohne Muster

**Stelle:** src/renderer/src/composables/use-session-terminal.ts:189 (pastePrompt); src/renderer/src/stores/entry-menu.ts:62-73; Aufrufer src/renderer/src/composables/use-review-handoff.ts:148

**Befund:** Kriterium 3 verlangt: „Jeder Weg, der einen Auftrag in ein Terminal tippt, nutzt die Muster des Anbieters der Session. Für einen Anbieter ohne Muster antwortet er mit einem geschlossenen Grund und tippt nichts.“ Umgestellt sind nur Workflow, Studio und Remote Control. „Notizen an laufende Session weitergeben“ (ReviewHandoff.vue, Ziel „session:<id>“) fügt den ganzen Auftrag per terminal.paste ein. Geprüft werden nur status === 'free', Vollbild, laufendes Anhängen und bracketedPasteMode, nicht der Anbieter und nicht der Bildschirm. Nachgestellt mit der echten TerminalPane.vue (Probe proben/terminal-94/dom/pane.test.ts): Session providerId 'gemini', Bildschirm „Allow command? 1. Yes 2. No“, dann insertPrompt(id, 'Auftrag'). Ausgabe je [Anbieter, Ziele, Ergebnis, eingefügt]: ["claude",1,true,["Auftrag"]] und ["gemini",1,true,["Auftrag"]]. Der Auftrag landet also auch an einer Rückfrage oder hinter halb getipptem Text. Enter folgt nicht, der Mensch hat geklickt, darum kein P0. Den Weg gab es schon vor dem Merge; er zählt, weil das Kriterium „jeder Weg“ sagt und die Kommentare des Tickets ihn unter „Der Grund je Weg“ nicht nennen.

**Gegenprüfung** (nachgestellt): Probe mit der echten TerminalPane.vue erneut ausgeführt: claude und gemini liefern beide Ziel 1, insertPrompt true, eingefügt ["Auftrag"], und das am Bildschirm "Allow command?". pastePrompt (use-session-terminal.ts:189) prüft weder den Anbieter noch eine leere Eingabe. Nicht nur theoretisch: Gemini-Sessions stehen mit providerId 'gemini' in der Liste (gemini-provider/conversations.ts:106). Sie haben ein eigenes Terminal (strategy 'direct' mit sessions), und listGeminiAgents meldet state 'done'. Dass eine echte Gemini-CLI Bracketed Paste einschaltet, ist nicht geprüft. Entlastung gesucht: Es folgt kein Enter, der Mensch wählt das Ziel und sendet selbst (Text insertHint), der Weg bestand vor dem Merge und ist im Diff unberührt. Das schließt P0 aus. Kriterium 3 sagt aber "Jeder Weg, der einen Auftrag in ein Terminal tippt", E205 verlangt für andere Anbieter einen geschlossenen Grund, und die Oberfläche nennt es selbst "Auftrag eingefügt". Weder Ticket noch Kommentare nehmen den Weg aus. Nach dem Wortlaut ist das Kriterium verfehlt. Eine Ausnahme müsste der Nutzer entscheiden.

**Vorschlag:** In pastePrompt den Leser des Anbieters der Session holen (promptReaderOf) und vor dem Einfügen showsEmptyPrompt auf screenOf(terminal) prüfen. Ohne Leser oder ohne leere Eingabe ablehnen und den Grund zeigen (heute 'blocked'). handoffTargets um Sessions ohne Muster kürzen. Test je Anbieter wie bei den anderen drei Wegen. Soll der Weg ausgenommen sein, muss das der Nutzer entscheiden.

## TERMINAL-2. P2 · Zwei Felder der Daten wirken nur auf einem Teil der Wege: `commandStarts` nur in Remote Control, `listedAs` nicht im Studio

**Stelle:** src/shared/rename/prompt-screen.ts:99-103; src/main/app/workflow-session-delivery.ts:90; src/shared/prompts/guards.ts:49; src/main/studio/handoff-queue.ts:168-173

**Befund:** `readsAsCommand` hat genau einen Aufrufer (src/main/remote-control/terminal.ts:179). Der Workflow sperrt fest mit `/^\s*[!/]/u` in guards.ts, das Studio prüft den Anfang gar nicht. `isFree` (mit `listedAs`) nutzen nur deliver-prompt.ts und Remote Control; `typeReference` prüft allein `status === 'free'`. Folge: Ein neuer Eintrag mit eigenen Anfängen (etwa `:` wie im Test) schützt nur Remote Control; ein Workflow-Auftrag `:q` ginge als Befehl hinaus. Heute ohne Wirkung, weil es nur den Eintrag für Claude Code gibt; dort bleibt nur `#` (steht als offene Frage im Ticket).

**Gegenprüfung** (am Code, nicht nachgestellt): Am Code bestätigt: readsAsCommand hat im Produkt nur den Aufrufer remote-control/terminal.ts:179. Der Workflow nutzt das feste /^\s*[!/]/u in guards.ts, sendExisting fragt den Leser nicht nach dem Anfang. typeReference (handoff-queue.ts:168) und deliveryStep prüfen nur status 'free', nicht listedAs. Heute ohne Wirkung für andere Anbieter, weil es nur den Eintrag für Claude Code gibt. Dort bleibt '#', als Frage im Ticket genannt. Der Studio-Verweis beginnt mit festem Text, fehlende commandStarts schaden dort nicht; es bleibt listedAs. Darum P2.

**Vorschlag:** In `sendExisting` den Anfang mit `input.readsAsCommand` prüfen, sobald die Frage zu `#` entschieden ist; in `typeReference` `input.isFree(listed)` statt des Statusvergleichs.

## TERMINAL-3. P2 · Das Aufnahmeskript lässt sich bei aktivem Kitty-Tastaturprotokoll nicht mit Strg+] beenden, die Aufnahme geht verloren

**Stelle:** scripts/fixtures/record-prompt-screen.mjs:14 und :53

**Befund:** Das Skript sucht nur das Byte 0x1d und reicht die Ausgabe des Programms unverändert an das Terminal des Nutzers. Schaltet die CLI dort das Kitty-Protokoll ein (CSI > 7 u), kommt Strg+] in Terminals, die es können, als ESC[93;5u. Nach meiner Kenntnis tut Codex das; mit der echten CLI ist es nicht geprüft, sie fehlt hier. Nachgestellt mit einem Ersatzprogramm in einer PTY: Eingabe b'\x1b[93;5u' ergibt „gespeichert: False“, die Taste geht als „^[[93;5u“ an das Programm. Eingabe b'\x1d' ergibt „gespeichert: True“. Der Mensch kann dann nur das Programm beenden und liest „ohne Strg+] nicht gespeichert“. Kriterium 2 ist offen und hängt genau an diesem Werkzeug.

**Gegenprüfung** (nachgestellt): Probe in einer PTY mit Ersatzprogramm erneut ausgeführt: ESC[93;5u ergibt gespeichert False und geht als ^[[93;5u an das Programm, 0x1d ergibt gespeichert True. Das Skript reicht CSI > 7 u unverändert an das Terminal des Nutzers und sucht nur 0x1d. Ob Codex das Protokoll einschaltet, ist mit der echten CLI nicht geprüft. Es trifft nur Terminals mit Kitty-Protokoll, ein anderes Terminal hilft. Nur ein Entwicklerwerkzeug, darum P2.

**Vorschlag:** Auch die Form CSI 93 ; 5 (mit optionalem Ereignistyp) u als Stopp erkennen.

## TERMINAL-4. P2 · Ein Eintrag für Codex oder Gemini nach Rezept macht vier Testdateien rot, das Rezept nennt keine davon

**Stelle:** docs/howto/eingabe-eines-anbieters.md:15-16; tests/unit/shared/rename/prompt-patterns.test.ts:33; tests/unit/main/app/workflow-existing-session.test.ts:168; tests/unit/main/remote-control/terminal.test.ts:73; tests/unit/main/studio/handoff-queue.test.ts:153

**Befund:** Aus dem Quelltext gelesen, nicht ausgeführt: Diese Tests setzen fest, dass 'codex' und 'gemini' kein Muster haben, etwa expect(promptReaderOf('gemini')).toBeUndefined() oder „writable ist false“. Das Rezept lässt nur prompt-recordings.test.ts laufen. Wer ihm folgt, sieht grün und bekommt in der CI Fehler in vier anderen Dateien. Kriterium 4 verspricht „einen Eintrag in den Daten und seine Aufnahmen, keinen Code“.

**Gegenprüfung** (nachgestellt): Nachgestellt: codex und gemini per Transformation in promptPatterns ergänzt (mit den Daten von Claude Code). Ergebnis: 8 Tests in genau den vier genannten Dateien rot, 55 grün. Das Rezept nennt in Schritt 4 nur prompt-recordings.test.ts. Produktcode ist nicht betroffen, und die CI fängt es, darum P2.

**Vorschlag:** In den Tests eine Kennung nehmen, die nie ein Muster bekommt, etwa 'unbekannt'. Oder die Anbieter ohne Muster aus promptPatterns ableiten.

## TERMINAL-5. P2 · deliverPrompt fällt ohne Leser still auf Claude Code zurück; dass der Workflow ihn übergibt, belegt kein Test

**Stelle:** src/main/terminal/deliver-prompt.ts:12-13 und :56

**Befund:** input ist optional mit Vorgabe claudeReader. Beide Aufrufer im Produkt übergeben ihn, die Vorgabe braucht also nur ein Test. Fehlt „input,“ in workflow-session-delivery.ts:112 oder „input: reader“ in remote-control/terminal.ts:160, meldet der Typecheck nichts. Auch die Tests bleiben grün, weil sie nur Claude-Sessions tippen lassen und claudeReader dort dasselbe tut (hergeleitet, keine Mutation ausgeführt). Ein künftiger Aufrufer nähme so unbemerkt das falsche Muster. Er tippte dann meist nichts und liefe in die Frist.

**Gegenprüfung** (nachgestellt): Mutation über ein Vite-Plugin außerhalb des Arbeitsbaums: "input," in workflow-session-delivery.ts und "input: reader," in remote-control/terminal.ts entfernt, die Anwendung ist protokolliert. Fünf betroffene Testdateien, 68 Tests, alle grün. Weil input optional ist, meldet auch die Typprüfung nichts (gelesen, nicht ausgeführt). Heute kein Fehlverhalten, beide Aufrufer übergeben den Leser: P2.

**Vorschlag:** input zur Pflicht machen und die Vorgabe streichen; der eine Test übergibt claudeReader.

## Widerlegt

- Die Daten können eine Eingabe im Rahmen mit rechtem Rand nicht beschreiben; das Rezept verlangt dann Code. Die Mechanik stimmt: In einer eigenen Probe liefert '│ >    │' false, ohne rechten Rand true. Ein Mangel folgt daraus nicht. Dass Gemini oder ein anderer Anbieter so zeichnet, belegt keine Aufnahme, auch der Befund räumt das ein. Ein Feld auf Verdacht widerspräche der Regel, Muster nur aus Aufnahmen zu bilden. Das Rezept nennt die Grenze offen, und die Folge ist sicher: Es wird nichts getippt. Kriterium 4 verlangt den Test eines Anbieters nur aus Daten, und den gibt es. Der Text "Claude-Code-Session" stimmt heute und wird erst mit einem zweiten Eintrag falsch. Zu klären mit der ersten Aufnahme (Kriterium 2 ist offen).

## Antworten der Umbau-Sitzung (25. Dezember 2026)

1. Prüfnotizen: keine Ausnahme, TERMINAL-1 gilt nach dem Wortlaut. Die Frage liegt beim Nutzer, bis dahin wird nach dem Kriterium gebaut.
2. `#` am Anfang bleibt bei Workflows für Claude Code frei.
3. Kein eigenes Ticket für die Aufnahmen: Kriterium 2 bleibt offen, bis sie da sind.

## TERMINAL-N1. P2 · Die Nutzerdoku nennt die neuen Bedingungen nicht

**Stelle:** docs/markdown-vergleich.md:42; docs/breaking-changes.md, Liste der Brüche.

**Befund:** Für „Im Terminal einfügen“ stehen dort nur freie, geöffnete Sessions und mehrzeiliges Einfügen. Dass die Eingabe leer sein muss, der Anbieter ein Muster braucht und Gemini damit wegfällt (E251), fehlt.

**Vorschlag:** Beides ergänzen, für Gemini mit dem Weg „Auftrag kopieren“.

## TERMINAL-N2. P2 · Eine freie, geöffnete Session ohne Muster fehlt in der Auswahl ohne Grund

**Stelle:** src/shared/i18n/de/review-handoff.ts und en/review-handoff.ts (`insertHint`); src/renderer/src/stores/entry-menu.ts:70-81.

**Befund:** Der Hinweis sagt weiter „Nur freie, geöffnete Sessions sind verfügbar.“ Eine Gemini-Session erfüllt das und fehlt trotzdem. Nachgestellt.

**Vorschlag:** „Nur freie, geöffnete Sessions, deren Eingabe Minimap erkennt (heute Claude Code).“, englisch entsprechend.

## TERMINAL-N3. P2 · „Die Eingabe im Terminal ist nicht leer“ stimmt bei Rückfrage, Menü oder sehr schmalem Terminal nicht

**Stelle:** src/renderer/src/composables/use-session-terminal.ts:201; `notEmpty` in review-handoff.ts (de und en).

**Befund:** Die Meldung kommt für jeden nicht erkannten Bildschirm und nennt keinen Ausweg. Nachgestellt. Der Auftrag geht nicht verloren, der Dialog bleibt offen.

**Vorschlag:** Wortlaut an `rename.notReady` in failures.ts angleichen.

## Grenze mit eigenem Ticket

Geprüft wird die leere Eingabe, nicht, ob sie zur gewählten Session gehört: Wer im selben Terminal über die Agent-Ansicht eine andere Session geöffnet hat, bekommt den Text dort, ohne Enter. Das war vorher auch so und hält das Paket nicht auf. Die Umbau-Sitzung sieht dafür ein eigenes Ticket vor.

**Behebung von TERMINAL-N1 bis N3:** behoben mit `a7100a40c`, am Diff und mit den berührten Tests nachgeprüft (113 grün).

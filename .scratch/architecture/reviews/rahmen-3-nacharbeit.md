# Befunde: Rahmen 3, Nacharbeit zu oberflaechen-architektur/03 und 74

Geprüft und gegengeprüft am 25. Dezember 2026 durch die Review-Sitzung. Merge `3418c964c`, Branch `pr-357/stand`. Kein P0, ein P1. **Behebung:** NACHARBEIT-1 behoben mit `c4d295ffc`; der Diff der Datei gegen den Stand vor Ticket 03 zeigt nur noch Importe und Store-Namen. NACHARBEIT-2 (im Umfang des Mindestvorschlags) und 3 behoben mit `931bd6965`, nachgeprüft und gegengeprüft, nicht in der laufenden App. W- und A-Nummern im Text sind die Nummern der beiden Prüfer (Wächter, Angreifer).

**Kriterien:** Ticket 03, Kriterium 3 ist im Wortlaut verfehlt (NACHARBEIT-1). Die Läufe zu 03 und 74 stehen aus. Der Rest ist am Code belegt, keine `expect(`-Zeile ist entfernt oder geändert.

## NACHARBEIT-1. P1 · Ticket 03, Kriterium 3 im Wortlaut verfehlt: zusammengelegtes beforeEach steht noch, nur als Abweichung vermerkt

**Stelle:** tests/unit/renderer/src/stores/terminals.sessions.test.ts:58

**Befund:** Das Kriterium verlangt: „Diff der Tests zeigt nur Importe und Store-Namen“. Der Diff von 3fbaca48e entfernt in dieser Datei das erste `beforeEach(() => { api = fakeApi() })` und setzt `api = fakeApi()` in das zweite. Die Nacharbeit trägt das im Ticketkommentar nach, stellt es aber nicht zurück. Es ist die einzige solche Stelle: Beim Abgleich aller Testdateien des Merges bleiben sonst nur Importe, Store-Namen, die Variablen dafür und ein Zeilenumbruch. Ablauf und Prüfungen sind gleich, keine `expect(`-Zeile ist betroffen. Der Fehler stammt aus 3fbaca48e; der geprüfte Merge fasst nur den Kommentar dazu an. Die praktische Folge ist gering, P1 allein wegen des Wortlauts.

**Gegenprüfung** (nachgestellt): Diff `3fbaca48e^1 3fbaca48e` über tests/ gelesen: In terminals.sessions.test.ts entfällt das erste `beforeEach(() => { api = fakeApi() })`, und `api = fakeApi()` steht neu im zweiten. Die übrigen Zeilen, die ich gelesen habe, ändern nur Importe, Store-Namen und die Variablen dafür. Die Prüfzeile von Kriterium 3 verlangt „Diff der Tests zeigt nur Importe und Store-Namen“, das ist im Wortlaut verfehlt. Der Kommentar in Ticket 03 („Abweichung, nachgetragen“) räumt es ein. Eine Zustimmung des Nutzers steht dort nicht. Der Fehler ist älter als 3418c964c, zählt aber, weil das Kriterium ihn verlangt. A21 ist nicht verletzt: Keine `expect(`-Zeile ist betroffen. Praktisch folgenlos, P1 allein wegen des verfehlten Kriteriums.

**Vorschlag:** Die zwei `beforeEach` wieder trennen (3 Zeilen, vorher `max-lines` 450 prüfen). Oder der Nutzer nimmt die vermerkte Abweichung ausdrücklich an, bevor der Haken gesetzt wird.

## NACHARBEIT-2. P2 · Das Terminal greift über Klassennamen auf einen Knopf des Rahmens zu und nimmt ihm den Fokus

**Stelle:** src/renderer/src/composables/use-session-terminal-focus.ts:82

**Befund:** `place.target?.closest('.fullscreen')?.querySelector('.pane-more')` und `menu.blur()`: ⋯ gehört `components/frame/PaneMenu.vue`, also dem Rahmen; `use-session-terminal-focus.ts` ist Bereich. A8 sagt „Fokus, Esc, Verlauf, Tabs und Ansagen bleiben beim Rahmen“, die Ansicht meldet über den Vertrag. Neu ist, dass die Ansicht ein Element des Rahmens steuert; bisher las `holdsFocus` das Feld nur. Weil es über das DOM geht, sehen es weder die Importliste noch fallow. Die Wahl der Dialoge (`rename` oder irgendeine `question`) und des Knopfes steht zudem im `watch` statt im reinen Modul `terminal/terminal-focus.ts`, wie es docs/architecture.md („Was ein Composable ist“) verlangt. Kein Verstoß mit heutiger Wirkung: Der Ansichts-Vertrag kommt erst mit Stufe 1, und die Grenzfälle halten (siehe `geprueft`). Der Merge führt die Stelle ein.

**Gegenprüfung** (am Code, nicht nachgestellt): Nur am Code geprüft, der Befund hält teilweise. Es stimmt: use-session-terminal-focus.ts:80-92 sucht per `.closest('.fullscreen')?.querySelector('.pane-more')` den Knopf aus components/frame/PaneMenu.vue und ruft `blur()`. Vorher las die Datei das Feld nur (`holdsFocus`). Die Auswahl der Dialoge und die Vorbedingungen stehen im `watch`. docs/architecture.md („Was ein Composable ist“) verlangt solche Entscheidungen im reinen Modul; das Vorbild `dialogKeepsKeys` liegt schon in terminal/terminal-focus.ts. Nicht haltbar ist ein Verstoß gegen A8: Der Ansichts-Vertrag kommt erst in Stufe 1, und Entscheidung 17 spricht von Stores des Rahmens. Das Terminal nahm die Tastatur schon vorher selbst. Kein falsches Verhalten gefunden: Der Eingriff greift nur, wenn das Feld aktiv ist, kein Overlay darüber liegt und genau ⋯ des eigenen Feldes den Fokus hat. Darum P2, nicht P1. Der Kern der Entscheidung bleibt in `focusStep`. Lohnt sich vor allem zusammen mit A1, sonst entsteht dieselbe Stelle ein zweites Mal.

**Vorschlag:** `PaneMenu.vue` weiß, dass sein Eintrag den Dialog öffnete. Es kann den Fokus nach dem Dialog selbst abgeben und dem Feld den Wunsch melden, für Session und Shell zugleich (löst W2 mit). Mindestens die Entscheidung als Funktion nach `terminal-focus.ts` ziehen und die Stelle im Ticket des Ansichts-Vertrags vermerken.

## NACHARBEIT-3. P2 · Derselbe Fokusverlust bleibt im Feld einer Shell: Nach „Terminal schließen“ und Abbrechen geht das Weitertippen auf ⋯ verloren

**Stelle:** src/renderer/src/composables/use-shell-terminal.ts:116 (paneHolds über `.shell-pane`); Gegenstück zur Korrektur in src/renderer/src/composables/use-session-terminal-focus.ts:82

**Befund:** Nachgestellt mit ShellPane, ShellTerminal und EnvironmentDialogs, einem xterm-Ersatz mit echtem textarea und `browserFocus`. Ablauf: Shell mit laufendem Programm, ⋯, „Terminal schließen“ (AskDialog), Esc. Stand 3418c964c: Fokus danach auf `button.pane-more`. Mit `returnFocus: false` als Vorgabe (Verhalten vor Ticket 74): Fokus danach auf dem textarea des Terminals. Der Rückschritt stammt aus Ticket 74, nicht aus diesem Merge. Der Merge behebt die Session-Hälfte und vermerkt die Shell-Hälfte im Ticket 74 als „Offen … nicht geändert“, ohne Folgeticket. „Umbenennen“ einer Shell ist kein Rückschritt: Der Dialog setzte `return-focus` schon vorher, der Fokus lag vor und nach 74 auf ⋯.

**Gegenprüfung** (nachgestellt): Mit eigener Probe nachgestellt (proben/rahmen-3a/gegen/ProbeShell.test.ts, angepasst aus der Probe des Melders). Sie nutzt ShellPane, ShellTerminal und EnvironmentDialogs, einen xterm-Ersatz mit echtem textarea und `browserFocus`. Ablauf: Shell mit laufendem Programm, ⋯, „Terminal schließen“, AskDialog, Abbruch über `cancel`. Heutiger Stand: Der Fokus liegt danach auf `button.pane-more`. Mit `returnFocus: false` als Vorgabe (Verhalten vor Ticket 74): Er liegt auf dem textarea. Ursache: `paneHolds` in use-shell-terminal.ts:116 prüft das ganze `.shell-pane`, darum liefert `focusStep` `none`. Der Rückschritt ist älter als 3418c964c und kommt aus Ticket 74. Der Merge berührt ihn, weil er dieselbe Ursache nur für Sessions behebt und die Shell in Ticket 74 als „Offen … nicht geändert“ vermerkt, ohne ein Folgeticket zu nennen. Kein Kriterium ist verfehlt: AskDialog setzte `return-focus` vorher nicht. Es gehen keine Daten verloren, und keine Taste geht in ein falsches Terminal, darum P2.

**Vorschlag:** Entweder dieselbe Abgabe von ⋯ in `useShellTerminal`, wenn `editing.asking` endet, mit einem Fall wie in TerminalPane.dialog-focus.test.ts, oder ein eigenes Ticket, auf das die Zeile „Offen“ verweist.

## Nebenbefund, älter als dieser Merge

Rechte Leiste mit Session B, Feld mit Session A: Liegt die Tastatur im Terminal B und öffnet und schließt sich „Umbenennen“ zu B, landet der Fokus danach im Terminal A. Weitertippen ginge in die falsche Session. Nur im Komponententest gesehen, nicht in der App. Ob dafür ein Bug-Ticket entsteht, entscheidet die Rahmen-Sitzung.

## NACHARBEIT-N1. P2 · Die Bedingungen von menuToRelease sind nicht getestet

**Stelle:** src/renderer/src/terminal/terminal-focus.ts:74-82. Streicht man die Zeile mit `fullscreen`, `hasKeys` und `covered`, bleiben alle Fokus-Tests grün, obwohl der Fokus dann auf `body` landen kann. Nachgestellt.

**Vorschlag:** Fälle für diese drei Bedingungen in terminal-focus.node.test.ts.

## NACHARBEIT-N2. P2 · Test und Kommentar sagen zu, ein Auslöser außerhalb des Feldes behalte den Fokus

**Stelle:** ShellTerminal.dialog-focus.test.ts:92-108; Kommentar terminal-focus.ts:69-73. Mit einem Terminal, das wirklich fokussiert, nimmt es den Fokus; so war es auch vorher. Nachgestellt.

**Vorschlag:** Den Fall streichen oder die Einschränkung wie in TerminalPane.dialog-focus.test.ts nennen, den Kommentar einschränken.

## Nachprüfung von NACHARBEIT-N1 und N2 (25. Dezember 2026)

Geprüft und gegengeprüft auf `6edd5ed0180e731e486850e56f9e75a5c514784c`: beide behoben. Streicht man je eine der drei Bedingungen von `menuToRelease`, wird je genau ein Fall rot. Der gestrichene Fall „Knopf außerhalb“ sagte etwas Falsches zu; geschwächt wurde nichts.

### NACHARBEIT-N3. P2 · Der Fall „anderer Knopf des Feldes“ kann nicht rot werden, wenn das Terminal den Fokus nimmt

**Stelle:** `tests/unit/renderer/src/components/terminal/ShellTerminal.dialog-focus.test.ts:91-100`

**Befund:** Eine Testlücke von vor dieser Behebung, kein Fehler im Produktcode. Das nachgebaute xterm nimmt den DOM-Fokus nicht. Mit `paneHolds: () => false` in `use-shell-terminal.ts:132` bleiben alle 78 zugehörigen Tests grün.

**Vorschlag:** Nach `opener.focus()` die Zeile `terminal.focused = false`, am Ende `expect(terminal.focused).toBe(false)`. Nachgestellt: heute grün, mit der Änderung oben rot.

**Behebung:** `cda558bca`, nachgestellt: mit `paneHolds: () => false` ist der Fall jetzt rot.

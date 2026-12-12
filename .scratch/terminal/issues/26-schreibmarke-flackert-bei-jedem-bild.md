# 26: Die Schreibmarke verschwindet bei jedem Bild von Claude Code für 100 ms

**What to build:** Bei jedem Bild, das Claude Code zeichnet, auch bei jedem Tastendruck, verschwindet die Schreibmarke im Terminal der Session für rund 100 ms. Sie „blinkt“ dadurch unregelmäßig, und das Tippen fühlt sich verzögert an, weil die Marke erst 100 ms nach dem Zeichen an der neuen Stelle steht.

**Type:** bug

**Status:** ready-for-human

## Was passiert

Bei jedem Bild, das Claude Code zeichnet, auch bei jedem Tastendruck, verschwindet die Schreibmarke im Terminal der Session für rund 100 ms. Sie „blinkt“ dadurch unregelmäßig, und das Tippen fühlt sich verzögert an, weil die Marke erst 100 ms nach dem Zeichen an der neuen Stelle steht.

## Was passieren sollte

Die Schreibmarke steht ruhig und wandert mit dem Zeichen, ohne Lücke. Verbirgt Claude Code sie wirklich länger, ist sie auch in der App weg.

## Schritte zum Nachstellen

1. Unter Windows eine Session öffnen und ins Eingabefeld tippen oder nur zusehen.
2. Die Marke verschwindet bei jedem Tastendruck kurz und im Leerlauf alle paar Sekunden (wenn Claude Code neu zeichnet).

## Befund

Gemessen am 2026-12-09 mit `claude` 2.1.340, `claude attach` über node-pty wie die App (DA1 beantwortet), mitgeliefertes und eingebautes ConPTY:

- Jeder Tastendruck ergibt ein ganzes Bild (rund 1,5 KB, `ESC[?25l ESC[H …`), danach `ESC[m` und genau 100 bis 101 ms später ein eigenes Stück `ESC[?25h`. Im Leerlauf kommt so ein Bild alle 2,5 bis 3,7 s.
- Das Echo selbst ist schnell: 1 bis 10 ms von `write` bis zur ersten Ausgabe an der PTY. Das Bündeln (5 ms, erstes Stück sofort) hält nichts auf.
- Das ConPTY reicht `ESC[?25l`/`ESC[?25h` unverändert durch und fügt keine eigene Pause ein (Probe mit einem Node-Programm, das selbst verbirgt und zeigt). Die 100 ms kommen also von Claude Code, nicht vom ConPTY; vermutlich auch unter macOS (nicht geprüft).
- xterm.js zeichnet die Marke ohne `cursorBlink` ruhig. Das „Blinken“ ist allein dieses Verbergen und Zeigen.

## Entwurf

Ein Filter in der Ausgabe des Hauptprozesses ([`terminal-output.ts`](../../../src/shared/terminal/terminal-output.ts), aufgerufen im [Session-Terminal](../../../src/main/terminal/terminal-runtime.ts) und [Start-Terminal](../../../src/main/terminal/start-terminal.ts)) für alle Systeme. Der Filter hält `ESC[?25l` bis zu 150 ms zurück. Trifft vorher `ESC[?25h` ein, entfallen beide Folgen. Die übrige Ausgabe geht unverändert und ohne Verzögerung weiter.

## Abnahmekriterien

- [x] Ein Test stellt das Bild aus der Messung nach (Verbergen mit dem Bild, Zeigen 100 ms später) und läuft nach der Behebung durch: Die Schreibmarke wird nie verborgen.
- [x] Verbirgt das Programm die Marke länger als 150 ms, kommt das Verbergen an.
- [x] Die Ausgabe selbst wartet nicht: Text geht im selben Aufruf weiter.
- [x] `npm run check` grün.
- [ ] In der App unter Windows nachgesehen: Die Marke steht beim Tippen ruhig.

## Comments

- 2026-12-09, angelegt nach Meldung „Cursor blinkt nicht regelmäßig, Eingaben fühlen sich leicht verzögert an“.
- 2026-12-09, umgesetzt: `steadyCursor` in `src/shared/terminal-output.ts`, in `src/main/terminals.ts` hinter dem `outputFilter`. Tests in `tests/unit/shared/terminal-output.test.ts` und `tests/unit/main/terminals.test.ts` waren vor der Umsetzung rot. Gegen eine echte Session (`claude attach`, mitgeliefertes ConPTY) nachgespielt: 11 Tasten und 10 s Leerlauf, kein `ESC[?25l`/`ESC[?25h` kommt mehr an, das Bild endet an der Stelle im Eingabefeld, Echo weiter 1 bis 10 ms.
- `npm run check` nicht grün: zwei Tests in `tests/unit/main/adapters/claude-cli/claude-cli.test.ts` („Steuerfolgen wie node:util“: Farbe mit Doppelpunkten, Titel mit Windows-Pfad) scheitern, ebenso ohne diese Änderung auf dem Ausgangsstand (Node 24.20.0). Typecheck, Lint und alle übrigen Tests grün, `quality` läuft durch. Darum bleibt das Kriterium offen.
- Offen: In der App nicht angesehen; die Messung lief außerhalb von Electron und xterm.js. Ob sich das Tippen nach der Behebung schnell anfühlt, ist darum nicht belegt; die Zeit von Taste bis Bild in der App (IPC, DOM-Zeichner, 1,5 KB ganzes Bild je Taste) ist nicht gemessen.
- Grenzen: Mit dem eingebauten ConPTY (nur, wenn das mitgelieferte fehlt) endet das Bild nicht an der Stelle der Marke; die Position kommt erst mit dem Zeigen. Dort steht die Marke jetzt 100 ms am Ende der Statuszeile, statt verborgen zu sein. Eine über zwei Stücke geteilte Folge geht unverändert durch (wie vorher). `start-terminal.ts` (Terminal für eine neue Session) hat den Filter nicht.
- Frage an den Nutzer: Ohne `cursorBlink` steht die Marke jetzt ruhig, sie blinkt nicht. Soll sie regelmäßig blinken (`cursorBlink: true` in `terminal-look.ts`)?
- 2026-12-09, Antwort: ja, und auch das Terminal für eine neue Session filtern. Umgesetzt: `terminalLookFor` setzt `cursorBlink`, außer bei `prefers-reduced-motion: reduce` (eigene Entscheidung, passend zu „ruhig statt aufdringlich“ in `PRODUCT.md`). `start-terminal.ts` filtert jetzt die Ausgabe ans Fenster; das Ergebnis (`stdout`, daraus liest die App die ID) bleibt ungefiltert. Tests in `terminal-look.test.ts` und `start-terminal.test.ts`. `npm run check`: wie oben nur die zwei vorbestehenden Fehler in `claude-cli.test.ts`.
- 2026-12-10, Ende Welle 3: `npm run check` grün (522 Testdateien). Offen ist nur der Blick unter Windows (Marke beim Tippen ruhig); das kann nur ein Mensch. Status `ready-for-human`.
- 2026-12-12, Abgleich mit `origin/main` (`324d9e2c`): Der [Test für die ruhige Schreibmarke](../../../tests/unit/shared/terminal/terminal-output.test.ts) enthält inzwischen auch geteilte Folgen und einen zwischen zwei Stücken ablaufenden Timer ([terminal/63](63-cursorfilter-an-streamgrenzen-absichern.md)). Die Sichtprüfung beim Tippen in einer echten Session unter Windows bleibt offen.

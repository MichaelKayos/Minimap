---
stage: verify
---
# 57: Status aus dem Datenstrom: prüfen, ob Claude Code das anbietet

**What to build:** Status aus dem Datenstrom: prüfen, ob Claude Code das anbietet.

**Type:** research

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 5.7, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 5.3; Review 8.3. **Was:** Orca liest ein Statusprotokoll über OSC-Sequenzen aus dem Terminal und nennt Claude Code als Quelle. Prüfen in der Doku von Claude Code und am echten CLI, ob und ab welcher Version es das gibt, was es meldet und ob es ohne Hooks und ohne Änderung der Konfiguration auskommt. Baut nichts.

## Abnahmekriterien

- [x] Im Ticket: Quelle, beobachtete Sequenzen, Vorschlag (zweite, schnellere Quelle neben der Abfrage, oder nichts).

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
- 2026-12-10, Recherche (Paket 5.7), Ergebnis: **Ja, Claude Code bietet ein Statusprotokoll über OSC an: OSC 7501, das „Program Status Protocol“. Es braucht weder Hooks noch Änderung der Konfiguration, aber der Terminal-Host muss eine Anfrage beantworten.** Kein Kriterium abgehakt (Spalte und Status unverändert).
  - **Quelle.**
    - Doku: <https://code.claude.com/docs/en/terminal-config>, Abschnitt „See session status in your terminal“. Dort steht: Wenn das Terminal das OSC-7501-Protokoll kann, zeigt es je Sitzung „working, waiting on you, or done“; „There is nothing to turn on in Claude Code“. Eine Format-Beschreibung der Sequenzen fehlt in der Doku. Das Changelog gibt die ersten beiden Seiten (bis 2.1.334) her, die Einträge zu 2.1.295 und 2.1.326 habe ich nicht gefunden (Seite zu lang für den Abruf).
    - Echtes CLI: `claude` 2.1.341 in einer PTY (node-pty, 120x40, Ordner `/home/luis/Minimap`, schon vertraut; kein Modellaufruf, nur Start, `/status`, Esc, `/exit`), Ausgabe roh mitgeschnitten. Dazu Zeichenketten aus der Binärdatei (`probe: no reply to OSC 7501 ; ? (from 0)`, `attach: OSC 7501 reply`, `probe: OSC 7501 reply`).
  - **Versionen (laut Doku).** Statusmeldung ab 2.1.295; für ein angehängtes Hintergrund-`claude attach` ab 2.1.326 (älter: `claude respawn <id>`). Im Test mit 2.1.341 bestätigt. Auf 2.1.341 ist die Stufe 2.1.295 selbst nicht prüfbar, die Zahlen stammen nur aus der Doku.
  - **Beobachtete Sequenzen** (Terminator BEL `\x07`; roh, 2.1.341):
    1. Beim Start eine Anfrage an das Terminal: `ESC ] 7501 ; ? BEL`. Es folgen weitere Anfragen im selben Zug (`ESC ] 11 ; ? BEL` Hintergrundfarbe, XTVERSION, DECRQM 2026). Ohne Antwort (so verhält sich xterm.js heute) sendet Claude Code **nie** einen Status, nur den Titel (siehe 4.). Der Test: Antwort `ESC ] 7501 ; ? ; ok BEL` (wie `7501;?;1`) schaltet das Protokoll frei; andere Antworten (`7501;!`, `7501;ok`, `7501;1`, `7501;v=1`) taten nichts. Das genaue Antwortformat steht nicht in der Doku; die Probe fand das erst durch Raten, die Form `7501;?;<irgendwas>` ist also nicht als Vertrag zu lesen.
    2. Nach der Antwort Statuszeilen: `ESC ] 7501 ; state=working:app=claude-code BEL` und `ESC ] 7501 ; state=idle:app=claude-code BEL`. Beobachtet im Leerlauf: `idle`, beim Zeichnen/Ausführen von `/status`: `working`, danach wieder `idle`. Schlüssel-Wert-Paare mit `:` getrennt, `app` nennt den Absender.
    3. Beim Beenden: `ESC ] 7501 ; state=clear BEL` (Status zurücknehmen), dann `ESC ] 0 ; BEL` (Titel leer).
    4. Ohne freigeschaltetes Protokoll kodiert Claude Code den Zustand im Titel: `ESC ] 0 ; ✳ Claude Code BEL` (U+2733) und `ESC ] 0 ; ◐ Claude Code BEL` (U+25D0) im Wechsel, im Leerlauf `ESC ] 0 ; Claude Code BEL`. Das ist ein Zeichenvorrat einer Anzeige, kein dokumentiertes Protokoll. Mit freigeschaltetem 7501 entfällt das Glyph im Titel (Doku). `CLAUDE_CODE_DISABLE_TERMINAL_TITLE=1` schaltet Titel und Statusmeldung ab.
    5. Weitere OSC, kein Status: `ESC ] 8 ; id=…;URL BEL` (Hyperlinks), `ESC ] 52` (Zwischenablage), `OSC 9`/`99`/`777` (Benachrichtigung nach `preferredNotifChannel`, nur bei erkanntem Ghostty, Kitty, iTerm2), `ESC ] 1337` (Bilder). Nichts davon sagt etwas über den Zustand der Sitzung.
  - **Nicht gesehen.** Der Zustand „waiting on you“ (Doku) ließ sich nicht auslösen: Er braucht eine Berechtigungsfrage, also eine Modellanfrage, die ich nicht stellen durfte. Die Wertemenge von `state=` ist damit nur `working`, `idle`, `clear` belegt; ob es `waiting` heißt und welche Felder hinzukommen, ist offen. Auch nicht geprüft: Verhalten unter Windows/macOS, Hintergrundsitzung mit `claude attach` (nur Doku), Verlust von Sequenzen bei geteiltem Datenstrom.
  - **Hooks und Konfiguration.** Beides entfällt: Es sind Ausgaben des Prozesses selbst, nichts wird in `~/.claude` geschrieben, es gibt keine Hooks und keinen Schalter. Voraussetzung ist nur, dass der Host (hier xterm.js im Terminal von Minimap) die Anfrage `OSC 7501;?` beantwortet; das ist eine Zusage von Minimap an Claude Code, aber keine Änderung seiner Konfiguration. Der Preis: Die Sequenzen laufen nur, wenn Minimap das Terminal selbst hält (Ort *App*, eigenes PTY). Für Sitzungen, die in einem fremden Terminal laufen oder im Hintergrund ohne `attach`, gibt es keinen Datenstrom; dort bleibt die Abfrage (`claude agents --json`, alle 2 s) die einzige Quelle.
  - **Vorschlag.** Vorerst **nichts bauen**, aber als zweite, schnellere Quelle vormerken. Gründe für „noch nicht“: Das Antwortformat ist nicht dokumentiert und wurde nur durch Raten gefunden, die Wertemenge ist unvollständig (`waiting` nie gesehen), und das Protokoll trägt keine Sitzungs-ID, sodass der Datenstrom einem Terminal, nicht einer Sitzung gehört (ein Zusammenführen mit `claude agents` bleibt nötig, nach `/clear` wechselt die ID). Ein Gewinn wäre eine Verzögerung von unter 2 s statt bis 2 s Abfrage, nur für Ort *App*. Das wiegt die Zusage nicht auf, dass Minimap sich zum Protokoll „bekennt“ (die Anfrage zu beantworten verändert Claude Codes Verhalten: Titel-Glyphen entfallen, Benachrichtigungen bleiben). Falls später doch: ein `parser.registerOscHandler(7501, …)` im Terminal-Renderer, Antwort auf `7501;?`, Status nur als zusätzliche Quelle vor der Abfrage, bei Widerspruch gewinnt die Abfrage; vorher mit einem echten `waiting`-Lauf und einem Nachlesen im öffentlichen Changelog (2.1.295, 2.1.326) die Wertemenge klären. Entscheidung beim Auftraggeber.
- 2026-12-10, Koordinator: von sessions/51 auf 54 umnummeriert, weil auf PR 20 zugleich `51-sessions-am-feature.md` entstand. Der Commit 83a4c9b5 nennt noch sessions/51.
- 2026-12-10, Koordinator, Abschluss Welle 5: Kriterium erfüllt. Ob OSC 7501 genutzt wird, entscheidet der Mensch. In die Prüfspalte.
- 2026-12-10, Entscheidung im Gespräch nach Welle 5: OSC 7501 wird nicht genutzt. Minimap beantwortet die Anfrage `OSC 7501;?` nicht; der Status kommt weiter aus der Abfrage. Das Kriterium war schon erfüllt; kein Folgeticket.
- 2026-12-10, Koordinator: von sessions/54 auf 57 umnummeriert, weil PR 20 sein `sessions-am-feature` auf 54 legte und `verknuepfung-aendern` auf 55. Aus demselben Grund heißen die neuen Tickets der Welle 6 sessions/58 („Status unbekannt“) und sessions/59 (Summe der Abweichungen).

# 12: Abnahme auf beiden Systemen

**Früher:** `windows-terminal/10`

**What to build:** Ein Mensch prüft am Ende, dass Windows sich glatt anfühlt und macOS unverändert ist. Die Tickets 01 bis 09 wurden nur unter Windows gebaut und geprüft.

## Windows, mit echtem `claude`

1. Neue Session starten, per Schnellstart und über den Dialog. Die Ansicht baut sich in einem Rahmen auf (Ticket 06).
2. Umgebung mit mindestens fünf Sessions öffnen. Die App bleibt bedienbar, die Kacheln füllen sich der Reihe nach.
3. Zwischen Kachel und Vollbild wechseln, geteilte Ansicht, Teiler ziehen, Fenster am Rand ziehen, maximieren.
4. Tippen, Strg+V mit Text, mit mehreren Zeilen, mit Bild. Umschalt+Enter. Strg+C zum Abbrechen und zum Kopieren. Rechtsklick. AltGr-Zeichen.
5. Session beenden, App mit offenen Terminals beenden. Im Task-Manager bleibt nichts zurück.
6. Die gepackte App (`npm run build:win`), nicht nur `npm run dev`.
7. Bildschirm auf 125 % und 150 %.

## macOS

Seit dem letzten Lauf auf einem Mac hat sich dort viel geändert, geprüft ist davon nichts. Belegt ist es nur durch Unit-Tests unter Windows.

**Was sich unter macOS geändert hat**

- node-pty `1.2.0-beta.19` statt 1.1.0 ([ADR 0006](../../../docs/adr/0006-node-pty-1-2-beta-wegen-gemeinsamem-pty-helfer.md)). Die Beta gilt auf beiden Systemen. Unter macOS läuft node-pty weiter im Hauptprozess, ohne Helfer (`app/pty-spawner.ts`).
- `claude` wird einmal über die Login-Shell aufgelöst und danach direkt gestartet ([ADR 0007](../../../docs/adr/0007-claude-einmal-ueber-die-login-shell-aufloesen.md), `adapters/platform/darwin.ts`, `darwin-runtime.ts`). Diese Hälfte von ADR 0007 lief nie auf einem Mac (Befund A6). Die Umgebung für `claude` wird unter macOS nicht bereinigt wie unter Windows (Ticket 03): `NO_COLOR` oder `CLAUDECODE` aus einer startenden Shell können dort ankommen.
- Die Start-Ansicht aus Ticket 06 gilt auf beiden Systemen (E-1), mit den Änderungen aus Feinschliff 04 bis 06 (Kaltstart, Texte, Kopfzeile, Wiederholen, Kacheln im Aufbau).
- Die Oberfläche gibt es auf Deutsch und Englisch, die Sprache steht im Menü und bleibt über einen Neustart ([Plan i18n](../../app-rahmen/specs/i18n.md)).
- Der Plan [Feinschliff](../../quality/specs/feinschliff.md): Kürzel im Menü mit Cmd (Ticket 13), Rückfragen, Raster, Fenster, Links. Was davon macOS trifft, steht in den Tickets jeweils als „nicht auf macOS geprüft“.

**Was ein Mensch auf einem Mac prüft**

1. `npm ci`, danach `npm ls node-pty` ohne Fehler.
2. `npm run check` grün. Am Ende nennt es die übersprungenen Tests mit Grund.
3. `npm run test:e2e` grün, alle Stufen (`fake`, `real`, `sprache`, `englisch`). Die Stufe `real` nutzt die echte Plattform mit nachgebautem `claude` vorn im `PATH`; unter macOS hängt sie davon ab, dass die Login-Shell diesen Ordner vorn behält (`testarchitektur/08`).
4. `npm run install-app`, dann Minimap aus dem Finder starten (Programme, nicht aus dem Terminal). Dabei ansehen, was im Paket liegt: `mac.files` in `electron-builder.yml` ersetzt die allgemeine Liste und besteht nur aus einem Ausschluss, bringt also vermutlich das ganze Repository mit (`prozesse-und-zusammenbau/08`).
5. Mit echtem `claude`: neue Session per Schnellstart und über den Dialog, eine vorhandene öffnen, Kachel und Vollbild, geteilte Ansicht, Teiler ziehen, Session beenden, App mit offenen Sessions beenden. Die Start-Ansicht zeigt einen Rahmen ohne Sprung.
6. Tastatur im Terminal: Cmd+V mit Text, mit mehreren Zeilen, mit Bild. Cmd+C kopiert. Wahltaste-Zeichen wie `@ { } [ ] | ~ €` kommen an. Die Kürzel aus `docs/user-flows.md` (Cmd+Shift+G, S, A, D, Cmd+O) erreichen das Menü.
7. Minimap einmal aus einer Shell von Claude Code starten (`open -a Minimap` oder die App direkt). Die Session ist farbig, `claude` verhält sich wie nach dem Start aus dem Finder (A6).
8. Sprache im Menü auf English, App neu starten: Sie bleibt Englisch.
9. Aussehen und Zeiten wie vor diesem Plan: WebGL, Menlo, kein Bremsen der Größe, alle Sessions hängen sofort an.
10. Seite „claude fehlt“: Minimap mit einem `PATH` ohne `claude` starten (etwa `claude` vorübergehend umbenennen). Die Seite sagt „Installieren mit diesem Befehl im Terminal:“ und zeigt `curl -fsSL https://claude.ai/install.sh | bash`; „Kopieren“ legt genau das in die Zwischenablage, der Befehl installiert Claude Code, „Erneut prüfen“ findet es danach. Unter Windows geprüft (4. Dezember 2026, Deutsch und Englisch), unter macOS nur aus dem Code.

**Blocked by:** 04, 05, 06, 07, 08, sessions/28, 09, 10, 11

**Status:** ready-for-human — Luis: die Abnahme unter Windows machen und auf einem Mac die zehn Punkte unter „macOS“ prüfen.

- [ ] Windows: alle sieben Punkte geprüft, Auffälligkeiten als neue Tickets angelegt
- [ ] macOS: `npm run check` und `npm run test:e2e` grün
- [ ] macOS: Punkte 4 bis 9 geprüft. Unterschiede zu vorher nur, wo sie oben stehen
- [ ] Die Zielwerte aus `spec.md` Abschnitt 6 sind mit einer Aufzeichnung belegt

## Comments
- Nachtrag 4. Dezember 2026 (Feinschliff 24): Die Zielwerte aus `spec.md` Abschnitt 6 haben jetzt eine Spalte „Nachher“ mit Aufzeichnung (`quality/assets/feinschliff/24-messung/`). Fünf von sieben erreicht; verfehlt: erste Ausgabe nach dem Start der PTY (Median 348 bis 365 ms statt unter 300 ms, Rest liegt in `claude attach`) und Hauptschleife beim Öffnen mit zehn Sessions (80 % statt 99 % unter 50 ms, Rechner ohne freien Zusagespeicher). Kriterium 4 darum nicht abgehakt.
- Gebündelt (6. Dezember 2026): Die Prüfung unter Windows ist Teil der [Windows-Abnahme in einer Sitzung](../../testarchitektur/issues/09-windows-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
- Gebündelt (6. Dezember 2026): Die Prüfung unter macOS ist Teil der [macOS-Abnahme in einer Sitzung](../../testarchitektur/issues/10-macos-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
- Gebündelt (6. Dezember 2026): Die Messung ist Teil von [Zehn Sessions auf einem Rechner mit genug Speicher messen](19-zehn-sessions-mit-genug-speicher-messen.md) und wird hier abgehakt.
- Gebündelt (6. Dezember 2026): Ob die verfehlten Zielwerte und die Bremse so bleiben, entscheidet [Verfehlte Zielwerte und die Bremse: entscheiden](21-verfehlte-zielwerte-und-bremse-entscheiden.md).

# `claude` einmal über die Login-Shell auflösen, dann direkt starten

Unter macOS startete bisher jeder Aufruf von `claude` eine Login-Shell (`zsh -l -i -c`), auch die Statusabfrage alle 2 Sekunden und jedes Terminal; die Ausgabe der Startdateien wurde mit Marken weggeschnitten. Jetzt liest die App einmal über die Login-Shell, wo `claude` liegt und welche exportierten Variablen gelten, und startet das Programm danach direkt, über Pipes wie in der PTY. Gelesen wird beim ersten Prüfen nach dem App-Start und bei jedem „Erneut prüfen“.

Ist `claude` in der Login-Shell kein Programm, sondern ein Alias, eine Funktion oder ein Builtin, bleibt der bisherige Weg über die Shell als Rückfall hinter derselben Plattform-Schnittstelle (`HostPlatform`). Dasselbe gilt, solange die Auflösung noch nicht fertig ist. Die Variablen eines Aufrufs setzt das Skript dort nach den Startdateien noch einmal, damit sie wie beim direkten Start zuletzt gelten (cli-aufrufe/61).

Unter Windows sucht die App wie bisher `claude.exe` im `PATH` und im Benutzerordner, zusätzlich `claude.cmd`, wie es eine Installation über npm anlegt. Eine solche Batch-Datei startet die App nicht über `cmd.exe`, sondern liest aus ihr das Ziel (`cli.js` mit Node oder eine `.exe`) und startet das direkt: `cmd.exe` kann Argumente mit Zeilenumbrüchen nicht weitergeben und würde Sonderzeichen in Nachrichten auswerten.

Preis: Ändert der Nutzer seine Startdateien (`PATH`, Variablen, Ort von `claude`), wirkt das erst nach „Erneut prüfen“ oder einem Neustart der App. Das weicht von Abschnitt 3 der Spezifikation ab, nach der jeder Aufruf die Umgebung der Login-Shell bekommt.

Messwerte: Dauer von `zsh -l -i -c true` und Last der Statusabfrage auf macOS stehen noch aus; sie brauchen einen Mac und werden in Ticket 15 nachgetragen.

Grundlage: Entscheidung E-2 im [Plan](../review/spec.md), Arbeitspaket 2.2, Befunde A7 und D5 im [Review](../review/review.md); entschieden am 4. Dezember 2026.

# Board und Markdown

Warum taucht eine Textdatei als Karte auf dem Workflow-Board auf?

## Ein Ticket, zwei Ansichten

Minimap liest die Ticketdateien eines Features ein. Die erste Überschrift liefert üblicherweise den Kartentitel. Wenn du auf dem Board ein Kriterium abhakst, ändert sich in der Datei das Kästchen von `[ ]` zu `[x]`. So kannst du die Änderungen zusammen mit dem Projekt versionieren.

## Triage und Fortschritt

Die Triage beantwortet die Frage, wer die Aufgabe übernehmen kann. Die Spalte zeigt, wie weit die Arbeit ist. Beim ersten Ticket bestimmt der Status **ungeklärt** die Spalte. Erst nach der Triage kannst du die Karte in eine andere Arbeitsspalte ziehen.

Weicht die Spalte von der Zuordnung des Status ab, merkt sich das Board die Spalte im Feld `stage` am Dateianfang. Wählst du einen neuen Status, entfällt diese Angabe und die Karte folgt wieder dem Status.

## Warum eine Prüfspalte?

Die Umsetzung und die Prüfung können bei verschiedenen Personen liegen. Die Prüfspalte hält die Übergabe sichtbar, bis jemand die neue Begrüßung mit dem Kriterium verglichen hat.

[Die Ticketfelder nachschlagen](fields.md)

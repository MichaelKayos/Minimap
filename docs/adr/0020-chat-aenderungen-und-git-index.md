# Änderungen aus dem Chat prüfen und zum Commit vormerken

Die [Änderungsprüfung](../../.scratch/native-agent-sessions/issues/19-aenderungen.md) erweitert [ADR 0016](0016-git-nur-fuer-worktrees.md) und ADR 0017 um die ausdrückliche Bearbeitung des Index. Eine Person kann nach der Prüfung einer Datei oder eines Abschnitts genau diesen Teil vormerken oder die Vormerkung aufheben. Das Ändern der Arbeitsdatei ist davon getrennt.

## Entscheidung

Der Port `NativeIndex` verwendet denselben Plattformstart wie `GitCli`. Der Hauptprozess prüft den gebundenen Arbeitsordner, verlangt die Wurzellage des Checkouts und bestimmt die Pfade aus `status --porcelain=v1 -z`. `rev-parse`, `ls-files`, `ls-tree`, `cat-file`, `check-attr` und `hash-object` belegen Lage und Inhalt. Bei der Übernahme in den Index muss Git den gelesenen Text oder seine Fassung mit LF bestätigen. Unbekannte Umwandlungen, Konflikte, Verweise und nicht darstellbare Dateien bleiben ohne Aktion.

Vor dem Schreiben erwirbt Minimap die Schreibreservierung und berechnet den Vergleich erneut. Der Renderer liefert nur Auswahl und Versionskennung. Der Hauptprozess erzeugt den Patch aus den geprüften Ständen, legt ihn in einem eigenen temporären Ordner ab und entfernt diesen nach `git apply --cached`. Die Plattform startet Git ohne Shell. Minimap liest den Index danach erneut. Die Aktion löst weder Commit noch Push aus und ändert keine Konfiguration.

## Grenzen

Die Arbeitskopie kann auch fremde Änderungen enthalten. Zurücksetzen ist nur mit geprüftem lokalen Vorher- und Nachherstand einer freigegebenen Datei möglich. Minimap wendet keine umgekehrten Anbieterpatches blind an. Eine Wiederherstellung setzt jede ausgewählte Datei einzeln mit Versionsprüfung zurück und hält beim ersten Fehler an. Das ist keine dateiübergreifende Transaktion. Prüfpunkte bleiben im Speicher des Hauptprozesses. Nach einem Neustart steht die Git-Ansicht unabhängig davon zur Verfügung.

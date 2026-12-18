# Git für neue Entwicklungsarbeit voraussetzen

15. Dezember 2026 · Welle 1 der Wiederherstellung der Git-Integration

## Entscheidung

Git 2.45 ist die vorläufige Untergrenze für den gemeinsamen Funktionsumfang. Die Git-Leiste allein lief in den Kompatibilitätsproben auch auf 2.44. Der lokale Markdown-Vergleich braucht zusätzlich `--no-lazy-fetch`, um beim Lesen nichts vom Remote zu holen. Geprüft wurde diese Grenze auf Windows. Vor einer plattformübergreifenden Freigabe müssen macOS und Linux folgen.

Der Hauptprozess prüft die tatsächliche Installation im Hintergrund. Stille Befehle und die sichtbare Git-PTY dürfen nur das geprüfte Programm verwenden. Alle Fenster teilen sich den Stand. Die erneute Prüfung verwirft veraltete Antworten. Eine Änderung der Umgebung des aufrufenden Systems kann einen Neustart erfordern.

Zu altes, fehlendes oder unbrauchbares Git sperrt neue Agentenaufträge über die Anbieterrichtlinie, die Projekteinrichtung und Git-Befehle. Öffnen, Dateiablage und das Anbinden laufender Terminals bleiben unter den bestehenden Projektregeln möglich. Git muss installiert sein, der Ordner selbst darf ohne Repository oder ersten Commit sein. Keine Installation, kein `git init`, keine automatische Änderung von `safe.directory`. GitHub CLI und Modellzugänge sind keine Voraussetzungen der Git-Prüfung.

## Manuelle Freigaben

Die ergänzende Sitzungsliste und die verbindliche Belegung sind getrennt. Nur für einen gemeldeten Ausfall der ergänzenden Liste darf der Anwender einen Versuch ausdrücklich erlauben. Eine abgebrochene Verbindung, ein unbekannter Schreiber, eine aktive konkurrierende Git-Änderung oder ein ungewisses Prozessende bleiben gesperrt. Die verbindliche Entscheidung trifft der Hauptprozess anhand der aktuellen physischen Arbeitskopie. Er nennt Aktion, Ordner und Schreiber. Bei einer manuellen Ausnahme muss der Git-Status einschließlich Branch und Elternstand bis zur erneuten Prüfung übereinstimmen. Der Vergleich ist keine externe Dateisperre oder Inhaltsgarantie für ungesicherte Arbeitsdateien.

Die Ausnahme gilt für genau eine Anfrage und wird weder von der Automatik noch von einem Folgeauftrag geerbt. Die Regel für bestätigte Bäume in [ADR 0023](0023-bestaetigter-commit.md) bleibt in Welle 1 unverändert.

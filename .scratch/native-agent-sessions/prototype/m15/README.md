# M15 · Interaktiver Clickdummy

**17. Dezember 2026 · Visuell abgenommen.** Die gemeinsame Gestaltung und die korrigierten Übergänge zwischen Worktrees, Sessions und Reviews sind bestätigt. [Clickdummy öffnen](clickdummy.html) · [Plan und technische Abnahme](../../specs/m15-plan.md). Die Freigabe zur Produktimplementierung steht aus.

## Nachprüfung der Integrationswege D49–D54

Jeden Fall mit einem frisch geladenen Beispiel beginnen. Die Simulation speichert den Zustand im Browserfenster bis zum Neuladen.

1. [Sessions](clickdummy.html#sessions) · In Minimap einen Entwurf beginnen. Zu Atlas wechseln, dort einen anderen Chat öffnen und zu Minimap zurückkehren. Die Entwürfe bleiben getrennt. Auch Zurück und Vorwärts prüfen.
2. [Worktrees](clickdummy.html#2) · Den Hauptordner ansehen, ohne die aktuelle Kopie zu wechseln. Neue Session starten. Am Eingabefeld stehen main als Ziel und feature/git-panel als aktuelle Arbeitskopie.
3. [Reviews](clickdummy.html#reviews) · Serie mit zwei Tickets starten. Einen Punkt bestätigen, pausieren und zurückkehren. Zweites Ticket einzeln entscheiden. Nur das erste bleibt pausiert. „Prüfung fortsetzen“ führt wieder zum zweiten Punkt.
4. [Nativer Schnellstart](clickdummy.html#3) · Text eingeben, im Reiter Reviews eine Prüfung mit Prüfchat öffnen und das Fenster auf 800 Pixel verkleinern. Zurück zum Arbeitsstand. Entwurf über den Schalter wieder öffnen und anschließend den getrennten Prüfchat prüfen.
5. [Sessions](clickdummy.html#sessions) · Neuen Chat starten, den Anhang vor dem Senden entfernen und eine Nachricht senden. Mit einem zweiten Chat vergleichen, der die Fassung wirklich verwendet hat. Frühere Verwendung und reiner Startbezug bleiben unterscheidbar.

## Reviews · Abgestimmter Einstieg mit PR #68

[Direkt zum Reiter Reviews](clickdummy.html#reviews) · [Abstimmung und Grenzen](../../specs/m15-reviews.md)

1. Unter „Tickets zuordnen“ die zwei Tickets mit Nummer 84 und ihren unterschiedlichen Featurepfaden vergleichen. Die Auswahl verändert kein Urteil.
2. Ticket öffnen, „Geführt prüfen“ wählen, zum zweiten Punkt gehen und eine Notiz beginnen. Pausieren und über den Namen des Arbeitsstands zurückgehen. Wieder öffnen und fortsetzen.
3. „Beanstanden“ wählen. Prüfchat öffnen und einen Entwurf schreiben. Beim Schließen kehrt der bisherige rechte Bereich zurück. Die Notiz sendet nichts.
4. Zwei Tickets für eine Serie auswählen. Eine Einzelentscheidung verändert nur dieses Ticket. Die Entscheidung ist auch im Backlog und im zweiten verknüpften Arbeitsstand sichtbar.

Die Demo zeigt die Übergänge. Diff, Runbook, reale Nachweise und Anbieterzugriffe bleiben beim Prüffluss aus PR #68.

## Neuer Chat und zugehörige Sessions · D47 und D48

[Direkt zum Tab Sessions](clickdummy.html#sessions) oder [zum neuen Chat im rechten Bereich](clickdummy.html#3). Die Demo startet mit „Nativ“. Der echte App-Standard bleibt unverändert. Unter „Einstellungen“ im Ribbon lässt sich für die Demo auf den bisherigen Startdialog umstellen. Der Pfeil neben „Neue Session“ öffnet die erweiterten Optionen.

1. Im Detail „+ Neue Session“ wählen. Der Editor bleibt sichtbar. Im rechten Bereich steht „Teile deine Gedanken“. Den angehängten Grundkontext aufklappen, entfernen oder zusammen mit der ersten Nachricht senden.
2. Unter „Sessions“ einen anderen Chat wählen und zum Entwurf zurückkehren. Die Zeile öffnet die bestehende Session rechts, der Pfeil die Hauptansicht. Die Auswahl allein löst keinen Versand aus.
3. Eine offene Auswahl im Editor ändern. Die alte Fassung darf nicht gesendet werden. Vor dem Senden den aktuellen Kontext erneut prüfen oder den Anhang entfernen.

## Gemeinsame Worktree-Ansicht · D46

[Weg 02 direkt öffnen](clickdummy.html#2). Im Ribbon bleibt nur „Arbeitsstände“. Die linke Liste enthält den Hauptordner und alle Worktrees in einer aufklappbaren Gruppe. Die Auswahl zeigt eine Vorschau. „Als Arbeitskopie wählen“ ändert den aktiven Ordner. „Zuordnen“ verknüpft bestehende Vorhaben. Über die verknüpften Zeilen geht es zurück in den Editor.

Zum Gegenprüfen bei „fix/kontext“ die Zuordnung lösen. Der Worktree bleibt sichtbar. Einen neuen Arbeitsstand daraus anlegen und die Kopie bewusst wechseln. Über „Neue Session“ lässt sich auch ein neuer Demo-Worktree mit optionaler Zuordnung anlegen. Alle Änderungen gelten nur bis zum Neuladen. Die bisherigen Verwaltungsaktionen und ihre Sperren sind als Vorschau angedeutet, vollständig zu prüfen in 74 und 75.

[Impeccable-Review und Nachprüfung](review.md) · 16. Dezember 2026

## Erneute Sichtprüfung D42–D45

Die gemeinsame Gestaltung der Arbeitsstände mit Worktrees, Sessions und Reviews ist angenommen. Die folgenden vier Beispiele prüfen die [Ergänzungen](../../specs/m15-entscheidungen.md) separat.

- [01 · Leerer Stand](clickdummy.html#1) · Rechts ist zunächst kein Balken sichtbar. Über „Aufgabe anlegen“ die erste Aufgabe hinzufügen und die Zählung prüfen.
- [06 · Direkte Entscheidung](clickdummy.html#6) · „Meine behalten“ wirkt sofort und lässt sich rückgängig machen. „Andere übernehmen“ erzeugt direkt eine Version. „Kombinieren“ öffnet den Entwurf.
- [08 · Drei Fassungen](clickdummy.html#8) · Erst exportieren, dann das Ziel lokal ändern und denselben Abschnitt über „Externe Bearbeitung simulieren“ ändern. Den Import prüfen. Pro Konflikt eine Fassung wählen oder kombinieren. Die Aktion unten bestätigt erst den gesamten Abgleich. Bei Abbruch bleibt die bisherige Fassung erhalten.
- [10 · Löschbestätigung](clickdummy.html#10) · Einen Beispielstand endgültig löschen und den Namen im kurzen Hinweis prüfen.

## Rundgang

[Clickdummy öffnen](clickdummy.html) oder direkt zum [Rundgang](clickdummy.html#rundgang). Im lokalen Checkout genügt ein Doppelklick auf die HTML-Datei. Der Browser lädt die Designvariablen, Schriften und das Logo aus dem Repository. Die Ribbon-Symbole stammen aus AppIcon.vue. Es ist kein Server nötig.

Der deutschsprachige Prototyp zeigt die [M15-Beschlüsse](../../specs/m15-entscheidungen.md) mit Beispieldaten. Er ist vom Anwendungscode getrennt. Zur Prüfung der Bedienwege sind mehrere Zustände absichtlich vorbelegt. Alle Änderungen gelten im aktuellen Browserfenster bis zum Neuladen. Für einen frischen Beispielbestand „Zurücksetzen“ wählen. Direkteinstiege beim Öffnen der Datei verwenden, innerhalb der Demo über „Rundgang“ wechseln.

| Weg | Zum Ausprobieren |
| --- | --- |
| [01 · Anlegen](clickdummy.html#1) | Vorlage und Namen wählen. Ein Ziel ändern, Aufgabe priorisieren und eigenen privaten Abschnitt anlegen. |
| [02 · Projekt](clickdummy.html#2) | Zwischen Minimap-Worktrees wechseln, dann den getrennten Atlas-Bestand öffnen. |
| [03 · Session](clickdummy.html#3) | Im rechten Chat den Anhang prüfen, Gedanken teilen und „Mit Kontext senden“ wählen. Im Tab „Sessions“ zum vorherigen Chat wechseln. |
| [04 · Quellen](clickdummy.html#4) | App-Architektur verknüpfen, Version festlegen und einzelne Inhalte aus Atlas nachladen. |
| [05 · Rechte](clickdummy.html#5) | Zugriff und Export getrennt einstellen, dauerhafte Leserechte erteilen und eine Sessionfreigabe widerrufen. |
| [06 · Änderungen](clickdummy.html#6) | Einen Vorschlag annehmen und den Konflikt mit einer eigenen Kombination auflösen. |
| [07 · Versionen](clickdummy.html#7) | Meilenstein benennen, zwei Fassungen vergleichen und einen Abschnitt wiederherstellen. |
| [08 · Markdown](clickdummy.html#8) | Export bestätigen, „Markdown“ erneut öffnen, externe Änderung simulieren und importieren. Für einen Konflikt davor denselben Abschnitt im lokalen Editor ändern. |
| [09 · Kontext](clickdummy.html#9) | Messwert und Sitzungszustand variieren, Verdichtung oder Übergabe in einen neuen Chat ausprobieren. |
| [10 · Lebenszyklus](clickdummy.html#10) | Pausieren, Ergebnis prüfen, fortsetzen und Abschluss bestätigen. Über das Statuswort archivieren, wiederherstellen oder löschen. |

Das Ribbon öffnet Arbeitsstände und Sessions. Titelzeile und Statusleiste schalten die Seitenelemente. Der rechte Bereich wechselt zwischen Kurzansicht, Git, Terminal, Studio und Session. Bei schmalen Fenstern liegen die Seitenbereiche über dem Inhalt. Escape schließt Dialoge. Strg oder Cmd und Eingabe senden einen Demoauftrag.

## Grenzen

Der Clickdummy simuliert Entscheidungen und sichtbare Ergebnisse. Er hat keinen Zugriff auf echte Sessions, Git, Nutzdateien, Konten, Modelle, MCP oder die Datenbank. Die Markdown-Simulation vergleicht Text pro Abschnitt. Der gezeigte Pfad, die Messwerte und Anbieterfähigkeiten sind Beispiele. Weitere Anwendungsbereiche sind als Rahmen angedeutet. Gleichzeitige Schreiber, Neustartfestigkeit, Berechtigungsschutz und Anbieterkompatibilität brauchen gesonderte technische Nachweise.

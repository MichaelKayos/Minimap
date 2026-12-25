# Vergleichsstände für Markdown

Über die Uhr in der Dokumentleiste und „Dokument vergleichen“ wählt man die Vergleichsbasis. Der aktuelle Text rechts ist der Entwurf, einschließlich ungespeicherter Änderungen. Die Quelle zeigt je Seite 60 nummerierte Zeilen. Die Kennung unter dem Dateinamen gehört zur ausgewählten Fassung.

| Auswahl | Herkunft und Gültigkeit |
| --- | --- |
| Beim Öffnen | Erster vollständiger, bearbeitbarer Dateistand dieser Ansicht mit dem Hash aus der Dateivorschau. Er bleibt beim Nachladen erhalten. |
| Letzte Prüfung | Zuletzt ausdrücklich bestätigter Prüfstand dieser Datei in dieser Umgebung. |
| Letzte Übergabe | Stand, der zur zuletzt bestätigten Übergabe gehört. |
| Git HEAD | Inhalt aus der zugehörigen Arbeitskopie mit der Kennung des Git-Blobs. Nur bei Auswahl gelesen, ohne Netz oder Checkout. Siehe [ADR 0020](adr/0020-markdown-gegen-head-vergleichen.md). |
| Benannter Stand | Auswahl anhand von Name, Zeitpunkt und Kennung aus der [lokalen Historie](markdown-historie.md). |

Fehlt die gewählte Fassung, erklärt der Dialog den Grund. Bei einem schnellen Wechsel darf eine verspätete Antwort die neue Auswahl nicht überdecken. Ein Git-Fehler, eine neu angelegte Datei oder eine inzwischen gelöschte Version lassen den Editor unverändert.

## Wortvergleich und Quelltext

„Zurück“ und „Weiter“ wechseln zwischen erkannten Änderungen. Die Auswahl bleibt beim Wechsel zwischen Quelltext und Wortvergleich erhalten. Eindeutige Übereinstimmungen eines entfernten und eingefügten Zeilenblocks gelten als Verschiebung. Mehrdeutige Wiederholungen bleiben getrennt.

Die Quellansicht hebt die betroffenen Zeilen hervor. Der Wortvergleich zeigt die jeweilige Stelle in der vorherigen und aktuellen Fassung mit Überschriften, Absätzen, Listen und Tabellen. Er verwendet nur Text und ausgewählte Strukturelemente. Links, Bilder und eingebettetes HTML werden nicht ausgeführt oder geladen. Damit die Ansicht auch bei großen Änderungen bedienbar bleibt, umfasst eine Probe höchstens 80 Zeilen und 8192 UTF-16-Einheiten pro Seite. Ein Hinweis macht den Ausschnitt kenntlich. Alle Zeilen sind in der Quellansicht verfügbar.

## Prüfen, kommentieren und zurücknehmen

„Als geprüft markieren“ übernimmt nur die ausgewählte Änderung in den lokalen Prüfstand. Bei einer Verschiebung gehören Ausgangs- und Zielstelle zusammen. Frühere geprüfte Änderungen bleiben erhalten. Überschneiden sie sich mit der Auswahl, lässt sich die letzte Prüfung als neue Basis wählen. „Alle als geprüft markieren“ übernimmt den gesamten verglichenen Text. Beide Aktionen schreiben ausschließlich die lokale Historie. Ein inzwischen geänderter Prüfstand wird durch das Feld `expected` vor einem veralteten Schreibauftrag geschützt.

„Kommentieren“ legt nach Freigabe über den bestehenden Rückmeldungsdialog eine Projektnotiz an. Bei einer Löschung stammt das Zitat aus der Vergleichsbasis, sonst aus der aktuellen Fassung.

„Änderung zurücknehmen“ liest die Datei erneut und prüft den Hash, den geöffneten Entwurf und die Auswahl. Nur bei Übereinstimmung wird der Entwurf geändert. Die übliche Speicherautomatik gilt weiterhin. „Rückgängig“ stellt die letzte Rücknahme in derselben offenen Datei nach erneuter Prüfung wieder her. Sobald eine andere Bearbeitung hinzukommt, wird der ältere Entwurf nicht über diese Bearbeitung geschrieben.

## Rückmeldungen abschließen

Mit „Erledigen“ in Minimap bestätigst du eine Rückmeldung. Die Bestätigung liegt lokal in `review-completions.json` in den App-Daten und gilt für die Umgebung, die Kennung der Rückmeldung und genau die bestätigte Dateifassung. Erneutes Öffnen hebt sie auf.

Ein extern gesetztes `status: done` erscheint ohne passende lokale Bestätigung als „Zur Prüfung“. Das gilt auch für Abschlüsse aus einem anderen Checkout, von einem anderen Gerät oder aus älteren Versionen ohne lokalen Nachweis. Die Datei bleibt beim Lesen unverändert. Bestätige die Rückmeldung nach der Prüfung in Minimap. Ein externes `status: review` bleibt eine Bitte um Prüfung.

## Auftrag übergeben

Wähle offene Rückmeldungen aus und öffne „Auftrag vorbereiten“. Für eine einzelne Frage gibt es „Agent fragen“ an der Textauswahl und im Abschnittsmenü. Die Vorschau trennt die eigene Frage vom zitierten Dokumenttext. Prüfe den vollständigen Auftrag und das Ziel vor dem Start.

- „Als Entwurf im Chat öffnen“ übernimmt den Auftrag in einen neuen oder freien Codex-Chat im Projektordner. Bereits vorhandene Entwürfe, Zitate, Anhänge und Dateibezüge bleiben unberührt. Die voreingestellte Session-Art und die Berechtigungen bleiben erhalten.
- Bearbeite den Entwurf im Chat und sende ihn dort ausdrücklich ab. Minimap prüft vorher die Dokumentfassung, die offenen Rückmeldungen und den Stand der Session erneut. Erst der bestätigte Start speichert den Vergleichsstand. Bei unklarem Versand prüfe den Chatverlauf, bevor du den Auftrag erneut vorbereitest.
- „Auftrag kopieren“ schreibt nur in die Zwischenablage. Das Kopieren verändert den Vergleichsstand nicht.
- „Im Terminal einfügen“ steht für freie, bereits geöffnete Sessions zur Verfügung, deren Eingabe Minimap erkennt, heute Claude Code. Für andere Anbieter, etwa Gemini, nimm „Auftrag kopieren“. Die Eingabe im Terminal muss leer sein: Bei einem Entwurf, einer Rückfrage oder einem Menü fügt Minimap nichts ein, und der Dialog bleibt offen. Das Terminal muss mehrzeiligen Text als zusammenhängende Eingabe annehmen. Bestätige nach dem Einfügen die Übergabe, wenn du den Stand für spätere Vergleiche merken möchtest. Sende den Text selbst im Terminal ab.
- „Neue Session starten und Auftrag senden“ startet eine Session im Projektordner mit manueller Berechtigungsprüfung. Der Schnellstart behält seine Einstellungen. Erst nach erfolgreichem Start wird der Vergleichsstand gespeichert.

Die lokale Historie merkt zur Übergabe den übergebenen Dokumentstand und die Kennungen und Versionen der ausgewählten Rückmeldungen. Vor der Kopie oder Übergabe prüft Minimap den Status und die Version der ausgewählten Rückmeldungen erneut. Direkte Fragen verändern den Vergleichsstand nicht. Eine bei einer Dateiänderung offene Frage bleibt zum Nachlesen erhalten und lässt sich erst mit neu gewähltem Kontext wieder übergeben. Die Bestätigung ändert den Status der Rückmeldungen nicht.

## Prüfstände und Übergaben erzeugen

Die aufrufende Ansicht hält vor dem Start das Paar aus relativem Pfad und tatsächlich geprüftem oder übergebenem Text fest. Erst nach bestätigter Aktion ruft sie die Historie des Editors auf.

```ts
const result = await useEditingStore().history({
  action: 'checkpoint',
  path,
  kind: 'review',
  text
})
```

- Für [dateien/80](../.scratch/dateien/issues/80-markdown-ruecknahme.md) gilt `kind: 'review'`. Bei einer Einzelprüfung dürfen ungeprüfte Änderungen nicht in den als geprüft markierten Stand gelangen.
- Für [dateien/87](../.scratch/dateien/issues/87-markdown-uebergabe.md) gilt `kind: 'handoff'`. Abbruch, reine Prompt-Kopie oder blockierte Session erzeugen keinen Stand.
- `'reason' in result` bedeutet Fehlschlag. Bei Erfolg liefert `result.entries` die Stände der Datei. Das Feld `id` ist die unveränderliche Versionskennung. `{ action: 'open', path, id }` liest den Text unter Prüfung der Zuordnung zur Datei und Umgebung.
- Der Hauptprozess ersetzt nur den bisherigen Stand desselben Typs und Pfads in der Umgebung des Absenderfensters. Benannte Stände, Entwürfe und die jeweils andere Basis bleiben erhalten. Die Prüfstände zählen nicht zum Kontingent der automatischen Historie.

Die Auswahl eines Vergleichsstands allein schreibt weder in das Projekt noch einen neuen Prüfstand.

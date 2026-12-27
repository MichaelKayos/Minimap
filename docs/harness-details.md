# Harness-Details

In der Sessionübersicht **Harness-Details** öffnen. „Letzte 5“ zeigt die jüngsten Eingaben der Umgebung. „Verlauf“ reicht bis zu 100 Eingaben zurück. Die Auswahl im Kopf beschränkt die Ansicht auf eine Session, auch für Terminalverläufe.

## Protokolle immer speichern

Auf der Seite oder in den Einstellungen der Erweiterung einschalten. Die Einstellung gilt für das lokale Profil und ist anfangs aus. Minimap speichert den normalen Chatverlauf bereits mit der Session. Ohne Aufbewahrung laufen die zusätzlichen Zeitmessungen nach 100 Zügen pro Session aus. Mit Aufbewahrung speichert Minimap zusätzlich die geprüften Diffs neuer Dateiaktionen mit der nativen Session, auch bei geschlossener Detailseite. Das lokale Sessionprotokoll enthält dann Dateipfade und geänderte Quelltextzeilen. Bekannte Schlüsselformate werden vor dem Speichern maskiert. Andere vertrauliche Daten können enthalten sein. Fehlende frühere Messungen lassen sich nicht nachtragen. Ausschalten beendet die zusätzliche Aufbewahrung für künftige Züge. Bereits gespeicherte Diffs bleiben lesbar. Das Löschen des nativen Sessionverlaufs entfernt auch die zugehörigen Messungen und Diffs.

Eine Session wählen und **Ganze Session** öffnen. „Ältere Züge“ und „Neuere Züge“ blättern in Abschnitten von 100. Die Seiten orientieren sich an der laufenden Nummer, damit neue Nachrichten die älteren Seiten nicht verschieben. „Zum Live-Verlauf“ zeigt wieder den Eingang. Die Aufbewahrung legt keine Kopie eines externen Terminalverlaufs an.

## Suche und Dateizeitachse

„Suche & Zeitachse“ durchsucht alle lokalen nativen Sessions der offenen Umgebung, einschließlich archivierter Sessions. Die Textsuche der App übergibt den Suchtext über „In nativen Sessions suchen“. Die bereits angezeigte Session lässt sich im Suchformular wechseln. Datumsgrenzen gelten einschließlich des letzten lokalen Kalendertags. Züge ohne Zeitangabe fehlen bei einem Datumsfilter.

Mit einem genauen relativen Pfad und leerem Suchtext zeigt die Dateizeitachse die jüngste Beobachtung zuerst. Sie folgt gemeldeten Umbenennungen mit bekanntem Vorgänger. Bei undatierten Zügen bleibt die Zuordnung auf die einzelne Session beschränkt. Ein Pfadtreffer belegt für sich keine Urheberschaft. „Geprüfter Diff“ kennzeichnet einen gespeicherten Beleg. Die Bezüge der Session verknüpfen bestätigte Commit-Ereignisse und zugehörige PRs getrennt. Das Git-Kontrollzentrum öffnet die Zeitachse am Pfad der ausgewählten Datei.

Die Suche zeigt 50 Treffer pro Seite. Inhalte bleiben bis zum Einblenden verdeckt. Ein Treffer öffnet die fixierte Eingabe, Antwort oder Änderung. „Zurück zu den Treffern“ erhält Filter und Position. Die Suche erfasst den sichtbaren Antworttext, die Eingabe samt Plananweisung und gespeicherte Diff-Blöcke innerhalb der Anzeigegrenzen. Interne Überlegungen und externe Terminaldateien bleiben außen vor.

## Speicher verwalten

Die Belegung zählt die UTF-8-Bytes der gespeicherten Diff-Einträge ohne den übrigen Chat und die umgebende Journalstruktur. Wähle einzelne Einträge oder setze Grenzen in Tagen und KiB. Null bedeutet unbegrenzt. Beim Bestätigen und beim Speichern neuer Diffs greifen zuerst die Altersgrenze, dann die Größengrenze mit den ältesten Einträgen zuerst. Unbekannte Zeitpunkte allein lösen keine Alterslöschung aus.

Ausschlüsse gelten profilweit oder nur im offenen Projekt. Ein Muster pro Zeile, etwa `*.env` oder `secrets/*`. Ein Stern erfasst auch Unterordner. Die Prüfung ignoriert Großschreibung und vereinheitlicht Schrägstriche. Prüfe bei Umbenennungen beide Namen. Ausschlüsse betreffen das zusätzliche Diff-Protokoll. Die normale Sessionhistorie kann weiterhin Pfade oder Text enthalten.

Die Vorschau nennt betroffene Sessions, Zeiträume und Datenmenge. Erst die Bestätigung entfernt gespeicherte Diffs des aktuellen Projekts. Globale Regeln unterdrücken auch Treffer in anderen Projekten. Bereits gespeicherte Einträge dort lassen sich im jeweiligen Projekt entfernen. Löschen erhält Chat und Messwerte. Ein Vermerk mit der Ereignisnummer hält gelöschte Diffs auch aus den flüchtigen Prüfständen der Ansicht fern.

## Einen Zug prüfen

Eine Zeile oder einen Schritt wählen. Der Stand ist damit fixiert. Der Verlauf läuft weiter, auch wenn der gewählte Zug aus der Liste fällt. „Zug aktualisieren“ ersetzt den Stand nur durch denselben Zug. „Neuester Eingabe folgen“ kehrt zur laufenden Ansicht zurück. Ein Wechsel der Session beginnt eine neue Auswahl. Die Fixierung gilt für die geöffnete Seite.

- **Eingabe** zeigt den abgesendeten Text, die vorangestellte Plananweisung und vorhandene Kontextverweise.
- **System** zeigt Anbieter, Modell, Freigabeprofil und gemeldete Tokenzahlen.
- **Aktivität** ordnet Werkzeuge, Freigaben, Zwischenmeldungen und Ausgabeblöcke zeitlich ein. Die Dauer kommt vom Anbieter oder aus zwei beobachteten Zeitpunkten. Parallele Balken überlappen sich. Ihre Summe kann die Laufzeit übersteigen.
- **Antwort** zeigt den sichtbaren Ausgabetext. Inhalte werden erst auf Wunsch eingeblendet. Die Maskierung bekannter Schlüsselformate ist kein vollständiger Schutz vor vertraulichen Inhalten.

## Messgrenzen

„Ablauf“ ordnet Modellantworten, Werkzeuge, Freigaben und Ausgabeblöcke auf einer gemeinsamen Zeitachse. Das erste sichtbare Ausgabestück markiert die Antwortlatenz. Die Summe einer Gruppe zählt überlappende Intervalle nur einmal. Nur ein gemeldetes Paar aus Beginn und Ende gilt als Modellaufruf. Ein erneuter Versuch ist eine Werkzeugaktion mit demselben Ziel nach einem Fehler. Das ist ein Hinweis, keine Aussage über die Absicht des Agenten.

„Änderungen“ zeigt Blöcke nur für lückenlos geprüfte Änderungen des Auftrags. Vollständige Vorher- und Nachherstände bleiben im begrenzten Arbeitsspeicher des Hauptprozesses. Nach einem Neustart zeigt „Im Sessionprotokoll“ die gespeicherten Diffs des jeweiligen Auftrags. Sie sind nur lesbar. Die Zuordnung prüft Auftragskennung, Folgenummer und Pfad. Die Anzeige und Speicherung sind pro Zug auf 64 Dateien und 64.000 Zeichen Diff begrenzt. Ohne passenden Prüfstand oder gespeicherten Diff bleibt nur der Dateihinweis. Der heutige Dateiinhalt ersetzt keinen früheren Prüfstand. Shell-Befehle können weitere Dateien verändert haben. „Commits und Pull Requests suchen“ liest lokale Fakten und den bekannten PR-Stand. Eine Beziehung zur Session belegt keine Urheberschaft für einen einzelnen Zug. Die Sprünge öffnen die Session, die lokale Revision oder den PR im jeweiligen Kontrollzentrum.

„Vergleich“ hält einen Ausgangslauf fest, auch über die Sessionauswahl hinweg. „Trends“ zeigt genau die links aufgeführten Züge, mit dem ältesten zuerst. Für eine ausgewählte native Session lädt „Ganze Session“ zusätzlich die Kennzahlen aller Seiten ohne Nachrichtentexte. „Systemkarte“ folgt der Live-Auswahl. Ein Klick filtert den Ablauf auf die gewählte Art und fixiert ihn.

„Bericht“ kopiert eine Grafik oder Markdown mit Kennzahlen und Status. Die Ausgabe enthält keine Prompts, Antworten, Konten, Sitzungsnamen, Pfade, Modellnamen, Werkzeugausgaben oder Kennungen. „Kosten“ zeigt gemeldete Beträge je Modell, wenn der Anbieter sie übermittelt. Die Zeitmessung des Claude-Adapters beginnt beim beobachteten Start einer Antwort und endet beim zugehörigen Stoppsignal.

Zeit und Kosten gehören zum einzelnen Zug. Kosten in USD stammen aus dem Ergebnis von Claude oder sind bei vorhandenem Modellpreis als Schätzung für Eingabe und Ausgabe gekennzeichnet. Die Schätzung berücksichtigt keine Cache- und Zusatzkosten. Unbekannte Beträge werden nicht als null angesetzt. Es gibt keine anteilige Umrechnung der Sessionkosten auf einzelne Werkzeuge.

Ältere Einträge ohne Absendezeit lassen sich nur innerhalb einer Session sicher ordnen. Terminalverläufe liefern eine Nachrichtenfolge ohne verlässliche Laufzeiten. Die native Ansicht liest den vorhandenen Verlauf der Umgebung ohne Übernahme der Session. Sie führt kein zweites Inhaltsjournal. Entwürfe, versteckte Überlegungen und binäre Anhänge gehören nicht zur Ansicht. Pro Zug zeigt sie höchstens 150 Schritte und je 100.000 Zeichen für Eingabe und Antwort. Werkzeugausgaben können bereits im Journal gekürzt sein.

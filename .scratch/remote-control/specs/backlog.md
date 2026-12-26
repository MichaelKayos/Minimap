# Remote Control – Backlog

Entwurf auf [#372](https://github.com/MichaelKayos/Minimap/pull/372) für das [Zielbild von Remote Control](https://github.com/MichaelKayos/Minimap/pull/386). Das Handy ist mit dem lokalen Minimap-Rechner verbunden. Auf dem Rechner genügt ein Projektordner mit Markdown und Frontmatter. Der gesamte Ablauf muss ohne Git-Installation, Repository, Anbieterzugang oder Internet funktionieren.

## Ein Beispiel am Handy

Im Projekt „Shop“ öffne ich „Backlog“. Unter „Feature-Backlog“ lege ich das Epic „Kaufabschluss“ und darin das Feature „Lieferadresse“ an. Aus zwei Tickets für Postleitzahl und Hausnummer bereite ich in „Planung“ den PR „Adresse prüfen“ vor. Nach dem Speichern kann ich den Entwurf später fortsetzen. Mit „In Arbeitsstände übernehmen“ erscheint derselbe lokale PR in meinem PR-Backlog. Ich öffne das erste Ticket, ändere seinen Stand und sehe beim Zurückkehren den aktualisierten Fortschritt. Auch nach einem Neustart kann ich den PR abschließen und über das Feature wiederfinden.

## Drei Ansichten desselben Projekts

Im Backlog stehen die drei Bereiche direkt zur Auswahl. Auf 360 px Breite führt eine Liste in eine Detailansicht. Zurück erhält Suche, Filter und Position. Projektwechsel trennt die Daten. Eine leere Ansicht bietet den ersten sinnvollen Schritt an. Die Ansichten verweisen auf dieselben Einträge.

### A1 · Feature-Backlog

- Epics, Features, Tickets und zugehörige lokale PRs suchen, anlegen, lesen, bearbeiten, priorisieren, verschieben, archivieren und wiederherstellen. Auch Features ohne Epic und Tickets ohne PR sind auffindbar.
- Features einem Epic zuordnen oder herauslösen. Tickets zwischen Features verschieben, Beschreibungen, Akzeptanzkriterien, Zuständigkeit, Blocker und Status pflegen. Beim Verschieben bleiben Links gültig.
- Bestehende PRs verknüpfen, Verknüpfungen lösen oder aus einer Auswahl „PR planen“ starten. Vom PR zurück zu den betroffenen Features und Tickets springen. Eine Verknüpfung zu lösen löscht kein Objekt.
- Vor dem Löschen betroffene Verweise zeigen. Bei enthaltenen Objekten zuerst eine neue Zuordnung oder das Auflösen der Beziehung anbieten. Kein stilles Löschen untergeordneter Inhalte.

### A2 · Planung

„Neuen PR planen“ funktioniert auch ohne Vorauswahl. Titel, Ziel, Umfang, Beschreibung und Reihenfolge der Tickets bearbeiten. Offene Fragen und Abhängigkeiten festhalten. Den Entwurf lokal speichern, weiterbearbeiten oder verwerfen. Ein verworfener Entwurf lässt die Tickets bestehen. Vor der Übernahme die Auswahl prüfen. Dieselbe PR-ID bleibt erhalten, auch bei erneutem Tippen oder einem Verbindungsabbruch nach dem Speichern. Es entsteht kein externer PR durch diesen Schritt.

### A3 · Arbeitsstände

„Meine PRs“ zeigt die eigenen lokalen PRs nach letzter Änderung. Nach Feature, Stufe und Blockade filtern und nach Priorität oder Aktualität sortieren. Pro Eintrag stehen Titel, Stufe als Wort, Ticketfortschritt (etwa „1 von 2 erledigt“) und der nächste Blocker. Ein PR ohne Tickets zeigt „Keine Tickets“. Die Details führen zur Beschreibung, den verknüpften Tickets und zum Feature. Stufe, Zuständigkeit und Blocker lokal ändern, abschließen und wieder öffnen. Abgeschlossene PRs bleiben über einen Filter erreichbar. Ein lokal abgeschlossener PR gilt dadurch auf GitHub oder Azure DevOps nicht als gemergt.

„Arbeitsstände“ bezeichnet hier die gewünschte Ansicht des PR-Backlogs. Der optionale fachliche [Arbeitsstand](../../../GLOSSARY.md) einer Session bleibt eine eigene Beziehung. Zur Anzeige ist kein Git-Worktree nötig.

## A4 · Markdown und Frontmatter als Grundlage

Der lokale Rechner liest die Projektdateien und bestätigt Änderungen nach dem lokalen Schreiben. Titel, stabile Identität, Beziehungen, Reihenfolge und Status stehen im Frontmatter, längere Texte und Kriterien im Markdown. Keine Zuordnung allein über Namen, Dateipfade oder externe Nummern. Ein Index für Suche, Filter und Fortschritt ist aus den Dateien wiederherstellbar. Nach manuellen Dateiänderungen nur betroffene Einträge aktualisieren. Beim Schreiben unbekannte Felder und fremde Textabschnitte erhalten. Bei konkurrierenden Fassungen den eigenen Entwurf zum Vergleich behalten.

| Gegenstand | Bestand und vorgeschlagener Übergang |
| --- | --- |
| Epic | Bisher in der Workflow-Konfiguration unter epics. Bestehende IDs und Zuordnungen lesbar halten. Für neue Projekte Markdown als führende Quelle vorsehen. Vor Migration von Altprojekten die Zuordnung prüfen und Dubletten verhindern. |
| Feature und Ticket | Vorhandene Bereichsdateien und Tickets unter dem konfigurierten Workflow-Ordner weiterverwenden. Bei fehlenden stabilen IDs einen kompatiblen Übergang vorsehen. |
| PR | Den [lokalen PR-Eintrag](../../../docs/agents/pull-requests.md) unter `.minimap/pull-requests/<id>.md` von der Planung an nutzen. Branch, Basis, Worktree, Anbieter-ID und URL dürfen fehlen. Keine erfundenen Git-Werte eintragen. |

Die lokale Zuständigkeit für „Meine PRs“ braucht eine Identität ohne Anbieterlogin. Ein neu angelegter eigener PR muss dort nach der Übernahme sichtbar sein. Fehlerhafte Dateien einzeln kennzeichnen und unverändert lassen. Alle übrigen Einträge bleiben bedienbar.

## A5 · API und Synchronisation

Die mobile Oberfläche nutzt lokale Operationen für Übersicht, Detail, Speichern, Zuordnen, Übernehmen und Statuswechsel. Eine Änderung trägt Auftrags-ID und gelesene Fassung. Der Rechner prüft Projekt, Geräterecht und Version. Er bestätigt die neue Fassung unabhängig von jedem Abgleich. Bei veraltetem Stand zeigt der Client den Konflikt. Bei unterbrochener Verbindung zum Rechner bleibt ein unbestätigter Entwurf als solcher sichtbar.

| Optionale Integration | Beitrag zum Abgleich |
| --- | --- |
| Git | Lokale Datensätze mit Ständen aus Branches abgleichen. Auch ohne Git bleiben alle lokalen Einträge lesbar und änderbar. |
| GitHub | Externe PRs verknüpfen und verfügbare Angaben wie Nummer, Reviews und Checks ergänzen. |
| Azure DevOps | Verfügbare externe PR- und Arbeitselementbezüge über die vorhandenen Fähigkeiten der Integration abgleichen. |

Nur unterstützte Aktionen anbieten. Veröffentlichen und Übertragen erfordern eine bewusste Auswahl. Abgleich arbeitet im Hintergrund und zeigt letzten Erfolg, laufenden Versuch oder Fehler direkt am betroffenen Eintrag. Verzögerte Antworten dürfen neuere lokale Änderungen nicht überschreiben. Abweichungen zur Entscheidung vorlegen. Nach einem Timeout erneut versuchen können, ohne einen zweiten PR zu erzeugen. Das Trennen einer Integration lässt die lokalen Daten bestehen.

## A6 · Geschwindigkeit und Abnahme

Lokale Liste zuerst liefern, Details bei Bedarf nachladen. Keine Git-Prozesse oder Anbieteranfragen im Wartepfad von Öffnen, Filtern, Navigieren oder Speichern. Abgleiche pro Projekt bündeln, Wartezeiten begrenzen und überholte Ergebnisse nach Projektwechsel verwerfen.

| Probe | Erwartung |
| --- | --- |
| Leerer Ordner, kein Git, kein Anbieter, nur lokale Verbindung | Den gesamten Shop-Ablauf einschließlich Abschluss, Wiederöffnung und Neustart ausführen. Kein Anmeldezwang, keine externen Aufrufe. |
| Index verwerfen, Ticket manuell ändern, Feature umbenennen | Aus Markdown neu aufbauen. Fortschritt und Verweise stimmen. Keine doppelten Einträge. |
| Bestehendes Projekt mit Epics, Tickets und PRs laden | Zuordnungen bleiben erhalten. Reines Öffnen schreibt keine Dateien um. |
| Alle Integrationen 60 Sekunden anhalten, dann Fehler liefern | Währenddessen alle drei Bereiche wechseln, suchen, einen PR planen und speichern. Die lokale Bestätigung erfolgt vor Freigabe der blockierten Antworten. |
| Zwei Geräte bearbeiten denselben PR, danach trifft ein alter Abgleich ein | Kein stiller Datenverlust. Nach Wiederholung erscheint der PR genau einmal. |
| Großer Bestand mit 100 Features, 2.000 Tickets und 200 PRs | Kalten und warmen Einstieg, Filterreaktion und Speicherdauer am Handy im LAN messen. Ohne Integrationen und mit blockiertem Abgleich vergleichen. |

Vorgeschlagene Zielwerte für den letzten Versuch im 95. Perzentil bei warmem Index sind unter 500 ms bis zur bedienbaren Liste, unter 100 ms für lokale Filter und unter 500 ms bis zur lokalen Speicherbestätigung. Vor Umsetzung mit einem Referenzgerät abstimmen. Noch keine Messwerte.

## Gates

Profilvorschlag **komplex** wegen der bestehenden Datenformate und Verträge. Zuerst klären, wie alte Epic-Konfiguration und lokale PRs ohne Branch mit vorhandenen Lesern zusammenspielen. Danach den mobilen Ablauf prüfen, die lokalen Vertragstests ohne Integrationen festlegen und erst dann den optionalen Abgleich ergänzen. Dieser Draft enthält weder eine Migration noch Änderungen an der Laufzeit.

# Wiederverwendbare Index- und CRUD-Ansichten

[Studio-Entscheidungen I24–I27](../spec.md) · [Prüfweg 63](../issues/63-index-und-verwaltung.md) · [Clickdummy](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html?bestand=gross#interviews)

## Geltungsbereich

Ein Index zeigt alle Einträge einer Art im aktuellen Projektordner. Die Detailansicht verwaltet einen einzelnen Eintrag. Bei Entwürfen und Prototypen öffnet der Name die Details. „Öffnen“ wechselt ins fachliche Werkzeug. Bei Features führt der Name direkt zur [Arbeitsfläche](../issues/64-feature-arbeitsflaeche.md). „Verwalten“ öffnet die allgemeinen Details. Die Sidebar ist der Schnellzugriff. Alle drei Sichten teilen dieselben Identitäten, Favoriten und Archivzustände.

Im HTML-Prototyp stehen dafür die gemeinsamen Funktionen `catalogIndex`, `catalogRows` und `catalogDetail` sowie die Studio-Zuordnung in `catalogRecords` und `studioGroups`. Die folgenden Vue-Komponenten sind ein Entwurf für die App.

## Sidebar und Index

1. Ideation und Suche bleiben fest oben. Jeder ausgeklappte Abschnitt zeigt nur aktive Favoriten und „Alle anzeigen“. Die zuletzt gesetzten Sterne stehen oben. Zuletzt verwendete Einträge werden ausschließlich im Index sortiert.
2. Suche in der Sidebar erfasst alle aktiven Einträge einschließlich der Werkzeuge eingeklappter Features. „Alle anzeigen“ öffnet den Index im Hauptbereich. Eine vorhandene Suchanfrage wird übernommen. Der Einstieg bleibt auch bei leerem Aktivbestand erreichbar.
3. Der Index hat die Filter Aktiv, Favoriten und Archiv. Aktiv umfasst die Favoriten, Archiv enthält ausschließlich archivierte Einträge. Die Suche prüft Name, Notiz, Status, Kennung und typabhängige Metadaten. Sortierung nach letzter Verwendung oder Name in beiden Richtungen. Die Trefferzahl folgt den Filtern.
4. Eine Prototypzeile entspricht der gesamten Versionsfamilie. Die aktuelle Version öffnet sich über „Öffnen“. Versionswahl und Verlauf bleiben im Werkzeug. Ein neuer Versuch erzeugt weder einen zweiten Stern noch einen neuen Indexeintrag.
5. Die Rückkehr aus den Details erhält Suche, Sortierung, Filter und Scrollposition. Der Fokus kehrt zur Zeile zurück. Wird die Zeile ausgefiltert, erhält das Suchfeld den Fokus.

## Komponentenvertrag für die App

Vorgeschlagener Ort ist `src/renderer/src/components/ui/`. Der fachliche Adapter liegt beim jeweiligen Bereich. Die Komponenten erhalten übersetzte Texte und typisierte Daten. Sie kennen keine Studio-Routen, Projektpfade, Stores oder IPC-Verbindungen.

| Baustein | Eingaben und Slots | Ereignisse und Verantwortung |
|---|---|---|
| `EntityIndex.vue` | `rows`, `query`, `sort`, `filter`, `total`, `state`, `labels`, Slots für Spalten, Zusatzaktionen und leeren Zustand | `update:query`, `update:sort`, `update:filter`, `create`, `inspect(id)`, `open(id)`, `favorite(id, value)`, `restore(id)`, `retry`. Suchfeld, Filter, Tabelle, kompakte Darstellung und Fokus. |
| `EntityCrudView.vue` | `record`, `mode`, `dirty`, `busy`, `errors`, `capabilities`, `labels`, Slots für Leseansicht, Formular, Beziehungen und Archivfolgen | `back`, `edit`, `submit`, `cancel`, `archive`, `restore`, `openRelated`. Gemeinsamer Rahmen, Feldfehler, Bestätigung und Schutz ungespeicherter Änderungen. |
| `EntityFavoriteButton.vue` | `pressed`, `label`, `disabled` | Meldet den gewünschten Zustand. Eigene Klickfläche mit `aria-pressed`. Aktivierung öffnet keine Zeile. |
| Bereichsadapter | Stabile IDs, typabhängige Felder, Aktionsrechte, Verknüpfungen, Rücksprungziel und Versionsstand | Bezieht Daten aus dem zuständigen Store, prüft Eingaben, startet fachliche Erstellungsabläufe und aktualisiert nach erfolgreichem Schreiben alle betroffenen Ansichten. |

`EntityCrudView` unterstützt die Modi Anzeigen, Anlegen, Bearbeiten und Archiv bestätigen. Bei vorgelagerten Freigaben führt `create` in den entsprechenden Ablauf. So kann dieselbe Komponente etwa eine Persona direkt anlegen und für ein Feature die Umwandlung eines Entwurfs anbieten. Die bestehenden Komponenten `AppIcon`, `ModalDialog`, `ConfigDiscardConfirm`, `LoadingNotice` und `ErrorDetails` wiederverwenden. Bei der Übernahme von Tabellenstilen aus `InboxDataTable.vue` die über die ganze Zeile gelegte Schaltfläche vermeiden, damit Stern und „Öffnen“ getrennt bedienbar bleiben.

## Studio-Adapter

| Typ | Anlegen | Lesen und öffnen | Bearbeiten und archivieren |
|---|---|---|---|
| Entwurf | Erste Nachricht in der Ideation senden | Actor, Idee und Gespräch | Anzeigename und Notiz. „In Feature umwandeln“ erhält das Interview und öffnet einen getrennten Feature-Chat. |
| Feature | Entwurf in ein neues, automatisch favorisiertes Feature umwandeln | Stabile Feature-ID, Interview, Research-Status und Prototypen | Anzeigename und Notiz. Die Person startet die Research getrennt. Historische Research-Definitionen bleiben unverändert. |
| Prototyp | Flow eines Features prüfen und freigeben, bestehende Prototypquelle hinzufügen oder eine Idee beginnen | Neueste Version, Versionsanzahl, Feature, Test und Verlauf | Anzeigename und Notiz der gesamten Familie. Archivierung bewahrt alle Versionen. |

Beim Umwandeln wechselt die Zuordnung des Interviews. Die App muss das Feature und seine Zuordnung gemeinsam speichern, bevor der Entwurf aus dem Index verschwindet. Ein erneuter Versuch darf kein Duplikat erzeugen. Das Feature kann ohne Research-Runde geöffnet werden. Notizen und eine ungesendete Antwort bleiben erhalten.

Archivieren ersetzt im Studio das endgültige Löschen. Die Bestätigung benennt genau einen Eintrag. Es gibt keine Kaskade. Beziehungen zeigen archivierte Ziele mit Status und bleiben zur Ansicht erreichbar. Wiederherstellen behält Identität und Favorisierung. Aktive Aufträge werden durch Archivieren weder neu gestartet noch beendet.

## Daten, Fehler und Prüfung

- Die App adressiert Einträge über Projektordner, Typ und stabile fachliche ID. Keine Identität aus der Listenposition ableiten. Vorhandene Lesemodelle von `InterviewList.vue` und der Studio-Sidebar anbinden. Gemeinsame Präsentationskomponenten erhalten nur die benötigten Felder. Rohnotizen und Chatverläufe gehören nicht in die Indexdaten.
- Anzeigename und Notiz werden getrennt von freigegebenen Inhalten versioniert. Die endgültige Aufteilung zwischen persönlichen und geteilten Daten ist offen. Der Clickdummy hält diese Angaben im lokalen Browser. Für temporäre Prototypen und den großen Beispielbestand gelten sie nur im Tab.
- UI-Texte in beiden Sprachkatalogen pflegen. Eingehende Daten an den bestehenden Grenzen validieren. Geschlossene Fehlergründe auf Feld- oder Ansichtsfehler abbilden. Bei Schreibkonflikten den Entwurf erhalten, Neuladen anbieten und keine fremde Fassung überschreiben.
- Komponentenproben mit zwei unabhängigen Adaptern. Getrennte Tests für leere Bestände, keine Treffer, Ladefehler, Schreibkonflikt, Fokus, Tastatur, lange Namen, Filterwechsel und verhindertes Doppelsenden. Integration für alle drei Studio-Typen einschließlich Versionswechsel, Archiv und Projektwechsel.

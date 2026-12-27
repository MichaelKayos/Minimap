# Persistenz hinter fachlichen Ports

Ein Entwickler soll für einen Bestand den Speicher wechseln können, ohne IPC, Fachregeln oder Benutzeroberfläche anzupassen. Nutzer behalten dabei ihre vorhandenen Profile, Freigaben und Verläufe. Der Plan betrifft die von Minimap verwalteten Profildaten. Das [Inventar](persistenz-inventar.md) ordnet jedem Bestand Quellen und ein Ticket zu.

[Prüfmatrix und Rückweg](persistenz-pruefung.md) · [Rezept für einen Speicherwechsel](../../../docs/howto/profilspeicher.md) · [Abstimmung zum Studio-ECS](persistenz-ecs.md)

## Ausgangslage und Entscheidung

[AppData](../../../src/main/ports/app-data.ts) verbirgt Dateizugriffe. Aufrufer kennen trotzdem Dateinamen, Schlüssel, Versionsregeln und teils rohe Objekte. [SessionStorage](../../../src/main/ports/session-storage.ts) hat bereits fachliche Operationen für ein Register. Der produktive native Verlauf ersetzt dagegen ein ganzes Dokument. Diese beiden Modelle haben unterschiedliche Garantien. [Speicherung und Betrieb](../../agent-providers/specs/speicherung.md) bleibt für Datenhoheit und Freigabe maßgeblich.

Wir führen die Zugriffe pro fachlichem Bestand zusammen. Eine gemeinsame CRUD-Schnittstelle würde dem Aufrufer weiterhin überlassen, wie er etwa eine Aliasbindung konfliktfrei anlegt oder wie er eine Version samt Index sichert. Diese Entscheidungen gehören in den jeweiligen Vertrag.

## Zielbild

```text
IPC → Fachmodul → schmaler Port ← JSON-Adapter → AppData → Profildatei
                                ← SQLite-Adapter → Worker → Register
                                ← Speicherersatz für Vertragstests
```

- **Fachmodule** entscheiden über Rechte, Konsistenz des Gesprächs, Übergänge nach einem Neustart, fachliche Vorgaben und den Umgang mit abgelehnten Änderungen. IPC übersetzt Anfragen und Ergebnisse.
- **Ports** unter src/main/ports liefern typisierte Daten und geschlossene Fehlergründe. Jeder Aufrufer erhält nur die benötigten Operationen. Vorhandene fachliche Schnittstellen bleiben erhalten, wo sie passen. Gemeinsame Datentypen folgen den [Schichtregeln](../../../docs/architecture.md). Adapter importieren keine Fachmodule.
- **Adapter** kennen Schlüsselbildung, Dateiformate, Abfragen, Valibot-Schemas für Fremddaten, Versionen, Sperren und die kleinste atomare Änderung. Die JSON-Umsetzung verwendet den vorhandenen Dateiersatz weiter. Dateiversion, fachliches Datenformat und SQLite-Schemaversion bleiben getrennt.
- **Zusammenbau** in host-parts, AppParts und compose wählt pro Bestand genau eine schreibende Umsetzung. Die Auswahl gilt für alle Fenster desselben Profils. compose importiert keine konkreten Adapter. Aufräumen und Abschluss ausstehender Schreibvorgänge gehören in den bestehenden App-Lebenszyklus.

### Beispiel für den ersten Schnitt

Heute liest createSettings ein untypisiertes Objekt und schreibt über setKey. Künftig lädt es über einen Port den geprüften gespeicherten Stand und speichert eine typisierte Änderung an genau einer Einstellung. Nur der JSON-Adapter übersetzt sie in einen Dateischlüssel. Ein zweites Fenster darf dabei eine Änderung an einem anderen Schlüssel behalten. Ein Speicherersatz simuliert Verzögerung und Ablehnung. Das Fachmodul entscheidet, wann es die Änderung veröffentlicht.

### Vertrag pro Bestand

1. **Geltung** festlegen, etwa Profil, Umgebung, Konto oder Dokument. Identität und Normalisierung müssen alte Daten wiederfinden. Persistierte Daten allein begründen keine Laufzeitberechtigung.
2. **Laden** darf asynchron sein. Ein synchroner Startpfad erhält bei Bedarf einen vorab geladenen Stand mit eindeutigem Eigentümer. Kein blockierendes Warten auf einen Worker. Ein fehlender Bestand ist von einem unlesbaren, beschädigten oder neueren Bestand zu unterscheiden, bevor Vorgaben geschrieben werden.
3. **Schreiben** als fachliche Operation definieren. Ein Wechsel zu Promises darf eine zusammenhängende Änderung nicht in ungeschütztes Lesen und späteres Überschreiben zerlegen. Reihenfolge, Konflikt, Wiederholung, Sichtbarkeit und Bestätigung festlegen. Bei mehreren Schreibern Atomarität im Speicher oder einen geprüften Versionsvergleich nutzen. Eine prozesslokale Warteschlange schützt nur diesen Prozess.
4. **Beenden** nimmt ab einem definierten Zeitpunkt keine neuen Änderungen an, wartet auf angenommene Arbeiten und meldet Fehler über den vorgesehenen Pfad. Keine stillen Erfolge, keine unkontrollierten Wiederholungen.
5. **Konformität** prüft dieselben fachlichen Szenarien mit JSON und Ersatz, für den passenden Ausschnitt auch mit SQLite. Tests für Dateirechte, beschädigte Bytes, Sperren und Worker bleiben adapterspezifisch. Der Plan ergänzt [architecture/122](../issues/122-paritaet-der-ersatzteile.md).

## Einführung und Rückweg

Zuerst das heutige Verhalten sichern und neue Direktzugriffe begrenzen. Dann die Einstellungen vollständig umstellen. Danach können die Bestände unabhängig folgen. Pro Ticket den alten Aufrufpfad ersetzen, zugehörige Ausnahmen aus der Ausgangsliste entfernen und die Tests mit isolierten Altprofilen ausführen. Bestehende Namen und Formate bleiben lesbar und beschreibbar. So kann man einen Schnitt durch Rückkehr zur vorherigen Verdrahtung zurücknehmen. Kein Doppelschreiben und kein automatischer Import beim Start.

Für Sessions zuerst JSON isolieren, dann die [Migrationsprobe](../../../docs/howto/session-migration.md) von der Quelldekodierung trennen. Nur die Probe darf einen separaten Zielbestand veröffentlichen. Bei einer Abweichung vor der Marke bleibt das Original maßgeblich. Eine Rücksicherung erstellt stets eine Kopie. Nach einer künftigen produktiven Umschaltung wäre ein Rückfall auf veraltetes JSON mit Datenverlust verbunden. Dafür ist vor Freigabe ein eigener Rückweg für zwischenzeitliche Änderungen erforderlich.

**Außerhalb dieses Plans** liegen produktive SQLite-Aktivierung, PostgreSQL-Betrieb, Synchronisation und ein Browser-Backend. PostgreSQL müsste etwa Konflikte über mehrere Verbindungen abfangen. localStorage kommt nur für passende kleine Bestände in einem geeigneten Browser-Kontext infrage. Mehrere Schlüssel bieten keine gemeinsame Transaktion. Ein neuer Adapter muss die Garantien des jeweiligen Ports nachweisen. Es gibt keinen direkten Speicherzugriff aus der Oberfläche der Desktop-App.

## Arbeitspakete

Die Spalte „Nach“ enthält die direkten Abhängigkeiten. 145–147 bilden den Einstieg. 154 und 155 führen die für den Import relevanten Zweige zusammen. 165 und 166 prüfen das Gesamtergebnis.

| Ticket | Ergebnis | Nach |
| --- | --- | --- |
| [145](../issues/145-schutz.md) | Bestehende JSON-Garantien mit Tests sichern | – |
| [146](../issues/146-grenze.md) | Zugriffsgrenze und Ausgangsliste einführen | 145 |
| [147](../issues/147-einstellungen.md) | Einstellungen als ersten vertikalen Schnitt umstellen | 146 |
| [148](../issues/148-verlauf.md) | Zuletzt genutzte Umgebungen und Einträge kapseln | 147 |
| [149](../issues/149-fenster.md) | Fensterzustand und Arbeitsbereiche entkoppeln | 147 |
| [150](../issues/150-sitzungsvorgaben.md) | Startauswahl und Automationen isolieren | 147 |
| [151](../issues/151-anbieter.md) | Anbietereinstellungen und Freigaben trennen | 147 |
| [152](../issues/152-herkunft.md) | Herkunft und direkte Aliase kapseln | 147 |
| [153](../issues/153-nativ.md) | Nativen JSON-Verlauf vom Sessionmodell trennen | 147 |
| [154](../issues/154-migration.md) | Importquellen vom Migrationsplan entkoppeln | 149, 150, 152, 153, 157 |
| [155](../issues/155-register.md) | Gemeinsamen Session-Vertrag gegen zwei Speicher prüfen | 154, agent-providers/08 |
| [156](../issues/156-worktrees.md) | Worktree-Merkliste und Setup-Freigaben entkoppeln | 147 |
| [157](../issues/157-board.md) | Lokale Board-Konfiguration isolieren | 147 |
| [158](../issues/158-ablaeufe.md) | Läufe, Regeln, Trigger und Arbeitsbereiche kapseln | 147 |
| [159](../issues/159-autopilot.md) | Autopilot-Konfiguration und Laufstand kapseln | 147 |
| [160](../issues/160-editor.md) | Entwürfe, Review und Markdown-Historie isolieren | 147 |
| [161](../issues/161-inbox.md) | Inbox-Ansicht und Entwürfe aus IPC herauslösen | 147 |
| [162](../issues/162-inbox-rechte.md) | Dynamische Inbox-Bestände abgrenzen | 147 |
| [163](../issues/163-studio.md) | Studio-Zuordnung und Übergaben kapseln | 147 |
| [164](../issues/164-forschung.md) | Forschungsdaten und Persona-Entwürfe isolieren | 147 |
| [165](../issues/165-abschluss.md) | Rohe Profilzugriffe aus dem Zusammenbau entfernen | 148, 151, 155, 156, 158, 159, 160, 161, 162, 163, 164 |
| [166](../issues/166-review.md) | Persistenzgrenzen und Rückweg prüfen | 165 |

Der [Zusatzbestand aus main](persistenz-inventar.md#zusätzliche-bestände-aus-main) ergänzt 149 (rechte Seitenleiste), 157 (Review, Rückgabe und Kosten je Epic) und 165 (Kostenbücher, Erweiterungen, Portgrenzen). Die gemeinsame Prüfung öffnet die Adapter mit einem Dateiprofil und dem Speicherersatz erneut.

## Gemeinsame Abnahme

Jeder umgestellte Bestand hat einen benannten Schreiber, dokumentierte Fehler- und Konkurrenzregeln und Tests für Altbestand, Änderung, Ablehnung und Wiederöffnen. Die Architekturprüfung schützt die Grenze auch bei neuen Aufrufern. Spezialzugriffe sind begründet und getrennt. Das Inventar wird beim Umbau aktualisiert. Vor Übergabe gelten die Prüfungen aus AGENTS.md einschließlich npm run check und npm run quality:change. Die abschließende Review dokumentiert offene Risiken getrennt von einer späteren Produktfreigabe.

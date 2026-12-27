# Vom Bildschirm zur zuständigen Funktion

Wenn im Systemmonitor eine lange Messung auffällt, beginnen drei Personen an verschiedenen Stellen. Eine Designerin möchte das Ergebnis besser erklären. Ein Entwickler möchte wissen, wo die Zeit verloren geht. Eine Erweiterungsautorin möchte dieselbe Messung für eine neue Funktion verwenden. Alle drei arbeiten an demselben Vorgang. Sie ändern unterschiedliche Module.

## Wer entscheidet was?

| Schicht | Besitzt | Darf kennen | Beispiel |
| --- | --- | --- | --- |
| Darstellung | Bedienung, Wortlaut, Fokus und Auswahl | Stores, Composables, reine Anzeigelogik und Katalog | [SystemMonitorPage.vue](../../src/renderer/src/components/system-monitor/SystemMonitorPage.vue) |
| Client im Fenster | Abo, Abmeldung und Verlauf der angezeigten Daten | Vertrag über den [einzigen App-Zugang](../../src/renderer/src/app/api.ts) | [use-system-monitor.ts](../../src/renderer/src/composables/use-system-monitor.ts) |
| Vertrag | Erlaubte Nachrichten, Schemas, Fehlergründe und Empfänger | reine Daten und Validierung | [monitor.ts](../../src/shared/contract/monitor.ts) |
| Fachmodul im Kern | Zulässigkeit, Zustandswechsel und Laufzeit seiner Arbeit | seine Ports, gemeinsame Regeln und die Einstiege benötigter Module | [system-monitor/index.ts](../../src/main/system-monitor/index.ts) |
| Port und Adapter | Der Port benennt den Bedarf. Der Adapter kennt Electron, das Betriebssystem oder einen Anbieter. | Adapter importieren Ports und gemeinsame Verträge | [ProcessMetrics](../../src/main/ports/process-metrics.ts) und [Electron-Adapter](../../src/main/adapters/electron/process-metrics.ts) |
| App-Zusammenbau | Auswahl der Adapter, Start, Verbindungen und geordnetes Ende | konkrete Implementierungen und Ports | [Einstieg](../../src/main/index.ts), [host-parts.ts](../../src/main/app/host-parts.ts), [compose.ts](../../src/main/app/compose.ts) |

**Plugins verbinden diese Schichten über definierte Beiträge.** Die [Beschreibung](../../src/shared/plugins/system-monitor/index.ts) nennt ID, Vertrag und Katalog. Der [Haupt-Teil](../../src/main/ipc/plugins/system-monitor/index.ts) verdrahtet die benötigten Ports und bindet das Modul an seinen Scope. Der [Renderer-Teil](../../src/renderer/src/plugins/system-monitor/index.ts) stellt die Ansicht bereit. Die App muss die Regeln der Seite nicht kennen. Andere Plugins greifen über registrierte Fähigkeiten oder den öffentlichen Vertrag zu.

## Ein Vorgang durch den Code

```mermaid
sequenceDiagram
    participant UI as Monitorseite
    participant IPC as Vertrag und Router
    participant Core as Systemmonitor
    participant Adapter as Prozessadapter
    UI->>IPC: monitor.watch
    IPC->>Core: watch(Fenster)
    loop nur bei sichtbarem Fenster
      Core->>Adapter: Prozesse und Terminalbäume lesen
      Adapter-->>Core: Werte oder nicht verfügbar
      Core-->>IPC: geprüfter MonitorSnapshot
      IPC-->>UI: monitor.snapshot
    end
    UI->>IPC: monitor.unwatch
    IPC->>Core: Abo beenden
```

Der [Router](../../src/main/ipc/router.ts) prüft Aufrufer und Eingabe. Die [Monitorroute](../../src/main/ipc/routes/monitor.ts) delegiert. Der [Monitor](../../src/main/system-monitor/monitor.ts) entscheidet, ob das Fenster sichtbar ist und ob ein Ergebnis noch ausgeliefert werden darf. Die [Messung](../../src/main/system-monitor/measure.ts) erstellt den Stand. Die [Diagnostik](../../src/main/diagnostics/index.ts) misst die Arbeit mit einem gemeinsamen Verlauf. Die Oberfläche formatiert die Daten. Eine Wiederholung der Darstellung löst keinen zweiten Messauftrag aus.

## Welchen Weg nehme ich?

| Änderung | Einstieg | Gegenprobe |
| --- | --- | --- |
| Wortlaut oder Format einer Dauer | Kataloge [Deutsch](../../src/shared/i18n/de/system-monitor.ts) und [Englisch](../../src/shared/i18n/en/system-monitor.ts), Darstellung | [Komponententest](../../tests/unit/renderer/src/components/system-monitor/SystemMonitorPage.test.ts) mit beiden Sprachen und fehlenden Werten |
| Sichtbarkeit, Messintervall, Abschalten | Fachmodul und Scope | [Leistungsvertrag](../../tests/unit/main/system-monitor/monitor.performance.test.ts) mit verborgener Seite und zweitem Fenster |
| Neues Datenfeld über Prozessgrenzen | [Anfrage oder Ereignis](anfrage-oder-ereignis.md), Schema und Verbraucher | Alte Nachricht ohne optionales Feld sowie ungültige neue Nachricht |
| Neue Betriebssystemfunktion | [Port mit Adapter](port-mit-adapter.md) | Testadapter liefert Erfolg, Verweigerung und fehlenden Wert |
| Funktion einer Erweiterung | [Neue Kern-Erweiterung](neue-kern-erweiterung.md) | Aktivieren, abschalten und erneut aktivieren ohne doppelte Ressourcen |
| Regel ohne Zugriff auf System oder Fenster | Reine Funktion wie [ECS-Verweise](../../src/shared/studio/ecs-identity.ts) | [Tabellentest](../../tests/unit/shared/studio/ecs-identity.test.ts) mit zwei Umgebungen und einer fehlenden Revision |

### Wie kommt ein weiterer Messpunkt dazu?

1. Im [Diagnosemodul](../../src/main/diagnostics/trace-store.ts) die Quelle und die erlaubten Operationsnamen deklarieren. Hier liegen die Grenzen für aktive Zugänge und Messdaten.
2. Der [Zusammenbau der Plugins](../../src/main/ipc/plugins/index.ts) bindet die Fabrik für einen Messzugang direkt an den [Systemmonitor](../../src/main/ipc/plugins/system-monitor/index.ts). Dieser öffnet den Zugang erst beim Start und ordnet ihn seinem Scope zu. Weder die Fabrik noch die Lesemethode des Speichers stehen in den gemeinsamen Ports.
3. Die fachliche Operation läuft genau einmal, auch wenn keine Messung möglich ist. Der [Trace](../../src/main/diagnostics/operation-trace.ts) ordnet den Schritt einer Anfrage zu und beendet ihn auch bei Fehler oder Abbruch. Der gespeicherte Datensatz enthält weder den Rückgabewert noch die Fehlermeldung.
4. Für die Anzeige ausdrücklich festlegen, welche Felder in den [Vertrag des Monitors](../../src/shared/contract/monitor.ts) gelangen. Der derzeitige Snapshot enthält nur den aktuellen Messdurchlauf. Keinen weiteren Timer pro Quelle anlegen. Beim Abmelden des Fensters endet seine laufende Beobachtung sofort, auch wenn der Fachaufruf erst später antwortet.

## Ein zweites Beispiel ohne Fenster

Ein Anbieter möchte eine Eigenschaft „Status“ mit einem Wahrheitswert ergänzen. Das [Studio-Register](../../src/shared/studio/ecs-registry.ts) prüft zuerst den ganzen Satz an Definitionen. Der Aufrufer kennt den Eigentümer bereits aus der Registrierung. Ein zweiter Anbieter mit demselben lokalen Namen ist zulässig. Eine Kollision im selben Namensraum lässt den bisherigen Stand vollständig bestehen.

```ts
const registry = createEcsRegistry()
const registered = registry.register('studio', [{
  owner: 'studio',
  name: 'status',
  kind: 'component',
  version: {major: 1, minor: 0},
  schema: [{name: 'open', type: 'boolean'}],
  inputs: [],
  outputs: ['open'],
  capabilities: []
}])
```

Nach erfolgreicher Registrierung bezeichnet `studio:status` den Typ. Die [Objektidentität](../../src/shared/studio/ecs-identity.ts) trennt davon die einzelne Instanz, ihre Umgebung und die angezeigte Revision. Eine gespeicherte Nutzlast besteht aus Typkennung, Version und Daten. Beim Lesen liefert das Register nur die bekannten, gültigen Felder und bewahrt den Originaltext separat. Ein unverändert weitergegebener Block verwendet `raw`. Eine Rekonstruktion aus der gefilterten Sicht würde unbekannte Felder und Formatierung verlieren.

Der [Vertragstest](../../tests/unit/shared/studio/ecs-registry.test.ts) zeigt Anbieterwechsel, doppelte Kennungen und eine neuere Hauptversion. Registrierung ist kein Ausführungsrecht. Der reine Teil liest keine Dateien, aktiviert keine Erweiterung und startet keinen Workflow. Diese Arbeit bleibt bei den jeweiligen Fachmodulen und beim Host.

## Vom Fachobjekt zur Variante

In der App öffnet **Studio → Produktmodell** die [Arbeitsbereiche](../../src/renderer/src/components/studio/model/ProductStudio.vue). Das Modell hat drei unterschiedliche Speicherorte und Lebensdauern.

| Inhalt | Zuständig | Speicherung |
| --- | --- | --- |
| Typen, Einträge, Regelkopie, Gruppen und übernommene Idee | [Studio-Store](../../src/renderer/src/stores/studio-model.ts) und [Produktmodell](../../src/main/studio/product-model.ts) | Gemeinsame Projektfassung mit Versionsvergleich |
| Auswahl der aktiven Markierungsregel | [Profiladapter](../../src/main/adapters/app-data/studio-profile.ts) | Lokal je Umgebung. Vor der Anwendung muss die gewählte Fassung im Projekt noch vorhanden sein. |
| Freier Prüfgraph, Testwerte, Positionen, Wiedergabe | [Regel-Editor](../../src/renderer/src/components/studio/model/RuleEditor.vue) | Flüchtig. Eine Gruppe ausdrücklich ins Modell übernehmen und das Modell speichern, um sie später wieder zu öffnen. |

Der BPMN-Editor verwendet weiterhin die Workflow-Ablage. Die Simulation wertet nur die gewählte Testfolge aus. In der Produktfunktion „Ziel zuordnen“ lässt sich der Mindestabstand der Standardregel aktivieren. Ein eigener Testgraph erhält keine Rechte für produktive Eingriffe.

Unter „Idee“ kann eine Person zwei lokale Entwürfe vergleichen oder einmalig Vorschläge von Claude anfordern. Die [Vorschlagsroute](../../src/main/ipc/plugins/studio-assistants/model-proposals.ts) prüft vor und nach dem Dialog die gewählte Umgebung, die Richtlinie und die Verfügbarkeit des isolierten Anbieters. Übergeben werden der Ideentext, die Fassung und nur nach Auswahl die Namen vorhandener Typen. Der Einmallauf hat keinen Zugriff auf die Projektdateien. Erst das Übernehmen eines Vorschlags ändert das Produktmodell.

1. **Lesen.** Für eine Ticketkarte liefert ein Fachadapter die Daten einer Komponente. Der Besitzer der Umgebung erzeugt eine [Projektion](../../src/main/studio/ecs-projection.ts) je Sichtberechtigung und schließt sie mit `dispose()`. Die erste Abfrage abonniert vor dem Lesen. Bei einer Lücke liest die nächste Abfrage den Stand neu. Die Quellrevision zählt Meldungen, die Objektfassung bestimmt, welche Beiträge zusammenpassen. Verweise werden nur innerhalb der sichtbaren Objekte aufgelöst.
2. **Bearbeiten.** Für eine Variante übernimmt der Editor den ursprünglichen Komponentenblock aus seiner autorisierten Quelle. Die gefilterten Werte der Lesesicht reichen für verlustfreies Speichern nicht aus. [Reine Regeln](../../src/shared/studio/ecs-revisions.ts) prüfen Knoten, Kanten und Auswahl sowie Änderungen an unbekannten Blöcken.
3. **Speichern.** Ein [Bearbeitungskontext](../../src/main/studio/ecs-revisions.ts) gehört zu einem Ziel und einem Bearbeiter. Beim Anlegen gilt `expected: null`, danach wird `expected` aus dem letzten Stand mitgegeben. Bei einem Konflikt beide Fassungen zum Vergleich anzeigen. Automatisches Wiederholen mit neuer Basis würde eine fremde Änderung überschreiben.

Unter `.minimap/studio/ecs/` liegt je Ziel eine versionierte JSON-Datei mit den Fassungen und ihrem jeweiligen Vorgänger. Der Dateiport prüft beim Schreiben die Version. Auch eine Rücknahme ändert die Dateiversion. Nach einem Neustart sind die Zweige und der aktuelle Stand wieder verfügbar. Auswahl und Rücknahmestapel bleiben lokal im Bearbeitungskontext. Die gesamte Datei darf höchstens 1 000 000 Byte belegen.

Die Tests für [Leserechte](../../tests/unit/main/studio/ecs-projection.test.ts) und [konkurrierende Änderungen](../../tests/unit/main/studio/ecs-revisions.test.ts) laufen ohne Studio-Fenster.

## Woher weiß das Studio, was läuft?

[studioRuntimes](../../src/main/app/studio-parts.ts) verbindet das [Inventar](../../src/main/page/runtime-inventory.ts) mit den lokalen Session- und Workflowmeldungen. Die Besitzer von Terminals, automatischen Agentenläufen und Erweiterungs-Host bestätigen Start und Ende direkt. Eine Registrierung allein sagt nichts über laufende Prozesse aus. Ohne Anmeldeprüfung bleibt der Anbieter als registriert gekennzeichnet.

Die interne Lesefunktion erhält genau eine Umgebung. Ohne Ordner liefert sie nur prozessweite und nicht zugeordnete Einträge. Sie kopiert die Zustände und enthält weder Befehle noch Ausgaben. Nach einem Verbindungsverlust gilt der Zustand als unbekannt. Fehlt bei der Wiederaufnahme eines Workflows der ursprüngliche Start, bleibt die Zuordnung offen. Die App hält aktive und bis zu 256 abgeschlossene oder ungeklärte Einträge im Speicher und verwirft sie beim Beenden. Ein künftiger Zugriff aus dem Fenster muss die Sichtrechte vor der Abfrage prüfen.

## Woran erkenne ich eine falsche Abhängigkeit?

- Eine Vue-Komponente entscheidet, ob ein Benutzer eine fremde Session ändern darf. Diese Prüfung gehört vor die Wirkung in das zuständige Fachmodul.
- Ein Plugin importiert das Verzeichnis eines zweiten Plugins. Zuerst klären, ob es einen Hinweis, eine Abfrage, einen Befehl oder einen austauschbaren Anbieter braucht. Die [Schnittstellenempfehlung](../../.scratch/architecture/research/plugin-app-core/schnittstellen.md) zeigt den jeweiligen Weg.
- Eine Messung verlangt das vollständige App-Objekt. Die Quelle erhält stattdessen nur den Messzugang. Das lesende Fenster erhält die freigegebene Projektion. Ein Protokolleintrag startet keinen Workflow.
- Ein neues Modul hat mehrere konkurrierende Einstiege. Unter `src/main/` beschreibt `index.ts` den Zugriff von außen. Interne Hilfen verbleiben im Modul. Für eine neue Zone das [Regelwerk](../architecture.md#richtung--werkzeug) und die Tests unter [tests/lint](../../tests/lint) prüfen.

## Geltungsbereich

Diese Karte erklärt den laufenden Code entlang eines Beispiels. Die [Architekturübersicht](../architecture.md) bleibt die Referenz für erlaubte Richtungen. Der [Integrationsplan](../../.scratch/architecture/specs/plugin-app-core.md) enthält die noch offenen Änderungen an Host, Kontext und Rechten. Für Messwerte aus weiteren Erweiterungen gilt der [Ausbauplan des Systemmonitors](../../.scratch/systemmonitor/specs/diagnostik.md).

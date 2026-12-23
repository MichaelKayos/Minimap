# Wiederverwendbare Komponenten für Agenten

[Komponentenbaukasten](../prototype/auswahlseiten/index.html#baukasten) · [Katalog](../prototype/auswahlseiten/index.html#komponenten) · [MCP-Kurzformat](mcp/README.md)

## Aus einer wiederkehrenden Frage wird ein Werkzeug

Zuerst im Katalog nach einer passenden Komponente suchen. Für eine einmalige Aufgabe genügt create_interaction. Wiederholt sich eine Kombination, beschreibt der Agent nur Felder und Zweck. Minimap erzeugt Eingabemaske, Pflichtprüfung, Vorschau, Tastaturbedienung und Antwortschema. Eine gespeicherte Definition lässt sich in mehreren Vorlagen und mit unterschiedlichen Auftragsdaten verwenden.

### 1. Definition prüfen und speichern

```json
{
  "name": "define_component",
  "arguments": {
    "requestKey": "release-check-v1",
    "action": "save",
    "definition": {
      "id": "release.check",
      "version": 1,
      "title": "Release-Check",
      "fields": [
        {"id":"decision","kind":"choice","label":"Wie sollen wir fortfahren?","options":[{"id":"pilot","label":"Pilotgruppe erweitern"},{"id":"hold","label":"Noch warten"}]},
        {"id":"reason","kind":"text","label":"Wichtigster Grund"},
        {"id":"todo","kind":"notes","label":"Nächste Schritte","optional":true}
      ]
    }
  }
}
```

save prüft immer und speichert eine unveränderliche Definition im berechtigten lokalen Bereich. validate prüft ohne Speicherung. Ein vorheriger validate-Aufruf ist optional. Jeder Schreibversuch hat seinen eigenen Wiederholungsschlüssel. Die Rückgabe liefert componentId, version und state mit valid oder saved. Keine neuen Tools pro Definition. Für die spätere Produktintegration veröffentlicht get_capabilities die Registrierungsfähigkeit. Der bestehende Katalog list_templates liefert über einen optionalen Filter kind=component nur Definitionen mit ID, Titel, Herkunft und verfügbarer Version. get_template mit derselben Art und expliziter Version gibt das Schema ohne frühere Antworten zurück.

### 2. Mit neuen Daten verwenden

```json
{
  "name": "create_interaction",
  "arguments": {
    "requestKey": "pilot-montag-1",
    "content": {"type":"component","componentId":"release.check","version":1,"inputs":{"subject":"Pilotstart am Montag"}}
  }
}
```

Der zweite Aufruf braucht weder eine neue Feldbeschreibung noch HTML. Der Nutzer sieht vor der Bestätigung den Gegenstand und die ausgewählten Werte. Beispiel für die Nutzlast des bestätigten answer-Ereignisses:

```json
{"componentId":"release.check","version":1,"values":{"decision":"hold","reason":"Der Migrationstest fehlt."}}
```

### 3. Wiederverwenden und erweitern

- Die ID ist im jeweiligen Katalogbereich eindeutig. Identische Daten unter gleicher ID und Version liefern denselben Eintrag. Geänderte Daten erfordern eine neue positive Ganzzahl als Version. Keine stille Umstellung auf latest. Unbekannte oder nicht zugängliche Versionen führen zu einem geschlossenen Fehler.
- Eine neue Verwendung erhält eine eigene interactionId und einen leeren Antwortentwurf. Modell, Version, Eingaben, lokale Antworten und Rechte bleiben getrennt. Nur bestätigte Feld-IDs und gültige Werte verlassen den Host. Ein alter Entwurf bleibt auch nach Veröffentlichung einer neuen Version an seiner Fassung.
- Felder sind text, notes, number, choice und many. Pflicht ist Standard. Nur optionale leere Felder entfallen. Zahl null bleibt ein gültiger Wert. Auswahl verwendet Options-IDs. Keine Duplikate oder unbekannten Felder. Maximal 20 Felder und 20 Optionen je Auswahl, mindestens zwei Optionen. IDs beginnen mit einem Kleinbuchstaben, haben höchstens 48 Zeichen und verwenden anschließend Kleinbuchstaben, Ziffern, Punkt, Bindestrich oder Unterstrich.
- Keine ausführbaren Ausdrücke, eingebetteten Rechte, Antworten, Pfade als Zugriffsrecht oder fremden Skripte. Anzeigenamen sind Text. Ablehnung erfolgt mit Feldpfad und Regel. Die deklarative Registrierung kann keine bestehenden Systemkomponenten ersetzen.
- Projekt- oder Teamveröffentlichung nutzt die Bereinigungs- und Vorschauwege aus 23. Vor Wiederverwendung einer importierten Definition Herkunft, Version, Sichtbarkeit und Validator erneut prüfen. Eine Freigabe zur Speicherung ist keine Freigabe zum Teilen. Custom verbleibt bei der isolierten Runtime.
- Im Clickdummy ist die Registrierung ausdrücklich lokal im Browser. Die Definition lässt sich als JSON exportieren und im Baukasten wieder einfügen. Wer den Browser wechselt, überträgt das JSON selbst. Die App verwendet später ihren eigenen Speicher. Browser-Speicher kann auf lokalen Dateiseiten eingeschränkt sein. Nur Beispieldaten verwenden.

## Sechs Fachkomponenten

| Typ | Entscheidung und Prüfdaten | Bestätigtes Ergebnis |
| --- | --- | --- |
| [adr](../prototype/auswahlseiten/index.html#adr) | Zwischen Parser-Erweiterung und Bibliothek abwägen. Nachteil zeigen, Entscheidung begründen, Wiedervorlage optional. | optionId, reason, revisit. Ein ADR bleibt bis zur gesonderten Übernahme ein Entwurf. |
| [api](../prototype/auswahlseiten/index.html#api) | Stand vorher und nachher, Verbraucher und Migrationsweg. Das Beispiel setzt eine vom Agenten gelieferte Verbraucherzuordnung voraus. | changeIds, policy aus preserve, version oder defer und note. Kein Deployment. |
| [database](../prototype/auswahlseiten/index.html#database) | Zwei Tabellen, Fremdschlüssel und neue Spalte mit Typ und Pflichtwert. Vorbelegung vorhandener Datensätze explizit zeigen. | tableId, column, type, required und fill. Keine Verbindung zu einer Datenbank. |
| [failure](../prototype/auswahlseiten/index.html#failure) | Startzeit des nächsten Versuchs ist die bisherige Dauer plus Pause. Ab der Erholungszeit gelingt ein Versuch. Alternative ist Abbruch oder eine potenziell veraltete lokale Kopie. | strategy aus retry, abort oder cache. Nur retry trägt retries und pauseMs. |
| [access](../prototype/auswahlseiten/index.html#access) | Rechte pro Rolle und Ressource. Vorgabe kein Zugriff. Gästezugriff auf Rohdaten braucht einen Grund. | grants mit roleId, resourceId und access aus none, read oder write sowie reason. Keine Rechtevergabe. |
| [impact](../prototype/auswahlseiten/index.html#impact) | Von einem geänderten Element aus rückwärts über uses zu allen Verbrauchern. Breitensuche liefert kürzeste Distanz, besucht jede ID einmal und endet auch bei Zyklen. | rootId und ausgewählte erreichbare testIds. Die Erreichbarkeit belegt keinen Fehler und startet keine Tests. |

Für jeden Typ gelten der [gemeinsame Vertrag](vertrag.md), die [Schutzgrenzen](sicherheit.md) und die [Abnahmeregeln](umsetzung.md#gemeinsame-abnahme). Im Produkt registriert jeder zuständige Auftrag seinen Typ mit Beispiel, Kurzbeschreibung, vollständigem Schema und fachlichen Ablehnungsfällen. Im Clickdummy sind die fachlichen Daten feste Beispiele. Ein allgemeiner Schema- oder Codeimport ist damit nicht freigegeben.

## Lokale Prüfung

```sh
node .scratch/agent-driven-interactions/specs/mcp/quick.mjs define
node .scratch/agent-driven-interactions/specs/mcp/quick.mjs component
node .scratch/agent-driven-interactions/specs/mcp/quick.mjs check
node .scratch/agent-driven-interactions/specs/mcp/component-check.mjs
```

Die ersten beiden Befehle geben Beispiele aus. Die Prüfungen arbeiten ohne Konto und ohne Netzwerk. Sie decken Definition, Versionskonflikt, ID-Prüfung, Pflichtfelder, erlaubte Antworten und ausgewählte Fachfehler ab. Der produktive MCP-Server und die Integration in echte Agentensessions bleiben Implementierungsaufgaben.

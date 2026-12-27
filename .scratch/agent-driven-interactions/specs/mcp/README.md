# MCP für Agenten · Kurzformat v1

**Ein Werkzeug für alle fertigen Komponenten.** Der Agent beschreibt die Aufgabe mit Daten. Minimap bindet sie an die aktuelle Session und übernimmt Darstellung, Eingabeprüfung und Rückgabe. Ein normaler Chatbeitrag genügt für eine kurze Sachauskunft. Bestehende native Fragen und Rechteabfragen behalten ihren Rückweg.

[Komponenten ausprobieren](../../prototype/auswahlseiten/index.html#komponenten) · [Vollständiger Vertrag](../vertrag.md) · [Ausführbare Beispiele](quick.mjs)

## In einem Aufruf fragen

Argumente für `interactions_create` im Server `minimap` ([ADR 0047](../../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)):

```json
{
  "requestKey": "release-1",
  "content": {
    "type": "choice",
    "question": "Wer soll zuerst testen?",
    "options": [
      {"id":"pilot","label":"Pilotteam"},
      {"id":"all","label":"Alle Nutzer"}
    ]
  },
  "waitMs": 15000
}
```

Der Server ergänzt Titel, Zweck, Darstellungsstufe und Modus. Er erzeugt genau eine Seite und wartet auf Wunsch begrenzt auf die erste Antwort. Der Agent muss vorher weder den Katalog laden noch HTML, CSS, JavaScript oder ein Antwortschema erzeugen. Das erste Beispiel kann mit einem Werkzeugaufruf abgeschlossen sein.

**Wenn die Person noch überlegt**, erhält der Agent beispielsweise dieses Ergebnis. Es steht im structuredContent in der Hülle der Agenten-API: `{ apiVersion, ok: true, result }`, ein Fehler als `{ apiVersion, ok: false, reason, detail? }`.

```json
{"interactionId":"i7","version":1,"state":"pending","cursor":0}
```

Fortsetzen mit `interactions_wait` und demselben Cursor. Die Seite bleibt offen.

```json
{"interactionId":"i7","afterSequence":0,"waitMs":15000}
```

**Wenn die Person gewählt hat**, liefert der ursprüngliche Aufruf oder der spätere Abruf dieselbe Ereignisform.

```json
{
  "interactionId":"i7",
  "version":1,
  "state":"answered",
  "cursor":1,
  "event":{"contract":1,"interactionId":"i7","version":1,"eventId":"e1","sequence":1,"kind":"answer","payload":{"optionId":"pilot"}}
}
```

Das Modell verwendet die ID pilot. Freitext, Rückfrage oder Ablehnung haben eigene Ereignisarten. Nur eine passende bestätigte Auswahl darf die zugehörige Verzweigung auslösen. Die Rückfrage request lässt die Frage offen und kann deshalb auch bei pending als event vorliegen. Neue Rückfragen und Korrekturen haben eigene Sequenzen.

## Eigene Bausteine

Mit [interactions_define-component](../komponenten.md) kann ein Agent ein Formular einmal deklarieren, prüfen und später über interactions_create mit ID, Version und neuem Gegenstand wiederverwenden. Der Aufruf `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs define` liefert ein vollständiges Beispiel für den [Baukasten](../../prototype/auswahlseiten/index.html#baukasten).

## Drei Wege zum passenden Baustein

1. **Bekannter Typ.** Direkt interactions_create aufrufen. Allein eine Option oder eine Empfehlung darzustellen bedeutet keine Vorauswahl.
2. **Unbekannte Aufgabe.** interactions_capabilities liefert die unterstützten Typen mit kurzer Aufgabe und Grenzen. interactions_docs mit `{"path":"quick/budget"}` liefert nur das konkrete Schema, einen kopierbaren tools/call und die Antwortfelder. Keine Pflichtabfrage je Nachricht.
3. **Sonderfall.** Mehrere Blöcke über Compose kombinieren, bestehende Vorlage nutzen oder mit Custom eine isolierte Seite liefern. Der vorhandene Tool-Vertrag bleibt bestehen. Ein Agent braucht keine eigene MCP-Funktion je Widget.

## Auswahlhilfe und fachliche Prüfungen

| Aufgabe und Beispiel | content.type | Eingabe neben type | Ergebnis oder Wirkung |
| --- | --- | --- | --- |
| [Stil wählen](../../prototype/auswahlseiten/index.html#stil) | style | subject, directions mit id, label, layout, palette, typeface und density | directionId, gewählte Eigenschaften, locked, target und optionaler Kommentar |
| [C4-Modell erkunden](../../prototype/auswahlseiten/index.html#architektur) | architecture | title, revision, elements, relations und views | informational, Rückfrage mit elementId und viewId nur nach einer Aktion |
| [Entwicklung und Architektur](../komponenten.md#sechs-fachkomponenten) | adr, api, database, failure, access, impact | Je Typ die für den Vergleich benötigten Beispieldaten | Strukturierte Wahl oder Entwurf ohne Ausführungsrecht |
| [Eigene Komponente](../komponenten.md) | component | componentId, version, inputs.subject | Bestätigte values unter den definierten Feld-IDs |
| Einzelentscheidung | choice | question, options | optionId aus den angebotenen IDs |
| [Zeit verteilen](../../prototype/auswahlseiten/index.html#budget) | budget | minutes, tasks mit Dauer | minutes und geordnete taskIds, keine Doppelung oder Überschreitung |
| [Auftrag klären](../../prototype/auswahlseiten/index.html#scope) | scope | subject | include, exclude und acceptance. Auftrag und Ziel sind Pflicht. |
| [Belege wählen](../../prototype/auswahlseiten/index.html#sources) | sources | options mit Anzeigename und optionaler Beschreibung | Nur ausgewählte sourceIds, keine Zugriffsrechte oder Dateiinhalte |
| [Alternativen gewichten](../../prototype/auswahlseiten/index.html#matrix) | matrix | criteria und variants mit Werten in Kriterienreihenfolge | variantId und Gewichte je ID. Keine automatische Übernahme des ersten Platzes. |
| [Vorschläge prüfen](../../prototype/auswahlseiten/index.html#batch) | batch | items | Je ID genau einmal accept, defer oder reject. Keine Dateifreigabe. |
| [Fehler eingrenzen](../../prototype/auswahlseiten/index.html#bug) | bug | subject und platforms | platformId, steps, expected und actual. Keine Skriptausführung. |
| [Übergabe vorbereiten](../../prototype/auswahlseiten/index.html#handoff) | handoff | subject | result, open, next und owner. Kein Versand an die genannte Person. |
| [Geführte Fragen](../../prototype/auswahlseiten/index.html#session) | grilling | steps mit stabilen IDs und optionaler when-Bedingung | Nur aktive Antworten und Kommentare. when referenziert eine frühere Frage und deren Option. |
| [Lernen](../../prototype/auswahlseiten/index.html#chat-quiz) | quiz | title und items mit Optionen, Lösung und Erklärung | Lokale Auswertung, nur bei Freigabe quiz_result |
| [Prüfen](../../prototype/auswahlseiten/index.html#chat-report) | report | title, revision und findings | published, erst auf Nutzeraktion request mit ausgewählten IDs |

Die Matrix berechnet je Alternative die Summe aus Wert mal Gewicht geteilt durch die Summe der Gewichte. Alle Werte liegen zwischen 0 und 5. Mindestens ein Gewicht muss positiv sein. Gleiche Werte bedeuten Gleichstand. Die sichtbare Rundung ist kein Entscheidungskriterium. Ein Beispiel kann fachlich zu einer bestehenden Vorlage gehören. Die Auswahlhilfe zählt Kurzformate und ersetzt keine Liste der Standardvorlagen.

## Betriebsregeln

- Kurzformat nutzt level quick. Entscheidungsseiten verwenden purpose decision und mode blocking. Quiz und Bericht verwenden ihren eigenen Zweck und informational. Das erzeugt keinen offenen Entscheidungszähler. Der ausführliche Vertrag deckt abweichende Modi ab. Den Titel liefern title, question, subject oder der lokalisierte Komponentenname in dieser Reihenfolge.
- waitMs ist optional, standardmäßig 0, im Entwurf höchstens 30.000 ms. Der Client muss ausreichend Zeit für seine eigene Transportfrist lassen. Informative Veröffentlichungen warten nicht. Kein enges Polling. Wo der Adapter Benachrichtigungen unterstützt, sind diese zu bevorzugen.
- Der Schlüssel requestKey bezeichnet die fachliche Absicht. Derselbe Schlüssel und dieselben Nutzdaten liefern im gebundenen Kontext dieselbe ID und den aktuellen Stand. waitMs und die JSON-RPC-ID gehören nicht zur fachlichen Identität. Veränderte Daten erfordern interactions_update mit baseVersion oder eine neue Absicht. Keine globale Wiederverwendung des Beispielschlüssels.
- Ein Lesezugriff bestätigt keine Zustellung. Nach Verarbeitung eventId für Deduplizierung speichern und nur lückenlos verarbeitete Sequenzen über interactions_responses mit ackThrough bestätigen. Transportabbruch ist keine Nutzerentscheidung.
- Der Host ermittelt die Session. Der Agent liefert keine Ziel-Session oder Dateipfade als Zugangsberechtigung. Der Terminal-Adapter kann die geprüfte Referenz zusätzlich als internen Link zeigen. Native Chats verwenden den identischen Zustand im Verlauf. Fremder oder veralteter Kontext wird abgewiesen.
- Bei ungültigen Daten vor Veröffentlichung keine Seite anlegen. Ein Toolfehler enthält einen stabilen Grund und einen maschinenlesbaren Feldpfad, etwa `{"reason":"invalid-input","detail":{"path":"/content/variants/0/scores","rule":"one_score_per_criterion","docs":"quick/matrix"}}`. Keine fremden Eingaben spiegeln. Nach Korrektur eines vor Erstellung abgelehnten Aufrufs darf derselbe Schlüssel erneut verwendet werden.

## Protokoll und Nachweis

Die [MCP-Tools-Spezifikation](https://modelcontextprotocol.io/specification/2026-07-28/server/tools) beschreibt inputSchema, outputSchema und strukturierte Ergebnisse. Minimap liefert zusätzlich denselben Inhalt als serialisierten Text. Fachfehler verwenden isError. Ungültige JSON-RPC-Anfragen bleiben Protokollfehler. Bei [Elicitation](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation) zeigt der Client die Anfrage. Hier bietet der Agent eine Seite direkt in Minimap an.

[quick.mjs](quick.mjs) ist ein ausführbarer Ausschnitt des Entwurfs. Er beschreibt fünf Tool-Profile einschließlich interactions_define-component. Die Schemata des Kurzformats stehen unter interactions_docs. Das kleine Schema in der Werkzeugliste prüft nur den gemeinsamen Rahmen. Der Server muss pro Typ das vollständige Schema sowie fachliche Regeln prüfen. Beispiele und Clickdummy verwenden dieselben [Beispieldaten](../../prototype/auswahlseiten/quick.js).

```sh
node .scratch/agent-driven-interactions/specs/mcp/quick.mjs index
node .scratch/agent-driven-interactions/specs/mcp/quick.mjs list
node .scratch/agent-driven-interactions/specs/mcp/quick.mjs matrix
node .scratch/agent-driven-interactions/specs/mcp/quick.mjs check
```

check prüft die Beispielfelder und ausgewählte fachliche Negativfälle. all gibt die zwanzig Aufrufe samt Schema für einen externen JSON-Schema-Prüfer aus. Es wird kein Server gestartet. Das Beispielskript ersetzt weder den Produktionsvalidator noch den Nachweis mit einem echten Provider.

## Gestaltung und Architektur

Mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs style` und `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs architecture` erhält der Agent vollständige Beispiele. Die [Fachregeln](../gestaltung-c4.md) beschreiben die Unterstützung für Varianten, Sichten, Prüfung und Übernahme. Die Zustandsänderung am Gast ist keine Änderung am Projekt.

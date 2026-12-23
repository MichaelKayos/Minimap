# minimap-interactions · Vertragsentwurf v1

MCP-Transport und Produktvertrag werden separat versioniert. Für die Umsetzung von Q22–Q30 und E8 gelten die folgenden Namen und Rückgabeformen. Alle Schreibaufrufe erhalten einen requestKey. Die Idempotenz gilt je Umgebung, authentisiertem Principal, Session und Werkzeug. Wiederholung desselben fachlichen Auftrags mit gleichem requestKey gibt dieselbe ID und den aktuellen Stand zurück. Abweichende Nutzdaten ergeben conflict. waitMs und die Transport-ID gehören nicht zur fachlichen Identität. Vor der ersten erfolgreichen Anlage abgewiesene Eingaben reservieren keinen Schlüssel. Eine fremde Session kann keine Ziel-ID vorgeben.

## Einstieg für Agenten

Das [Kurzformat](mcp/README.md) ergänzt create_interaction. Nur requestKey und content sind dafür Pflicht. Die App leitet Standardwerte ab und liefert für den gewählten Typ einen festen Antwortvertrag. Die zwanzig ausführbaren Beispiele sind eine Auswahl der häufigsten Aufrufe. Erweiterte Konfiguration, freie Schemata und Custom-Seiten verwenden den ausführlichen Vertrag. Der Server veröffentlicht je Fähigkeit nur eine Werkzeugdefinition mit beiden akzeptierten Formen.

style verwendet purpose decision. architecture verwendet purpose report und standardmäßig informational. [Modellvertrag und Rückgaben](gestaltung-c4.md) ergänzen die allgemeinen Ereignisregeln.

## Zuständigkeit der Versionen

version bezeichnet die unveränderliche Inhaltsfassung. revision bezeichnet den änderbaren Stand der Interaktion, sequence die Reihenfolge freigegebener Ereignisse. Zählung beginnt bei 1. Cursor 0 bedeutet, dass noch kein Ereignis verarbeitet wurde. Ein Leseaufruf quittiert nichts. Bei einer Lücke oder Wiederholung bleiben nicht bestätigte Ereignisse über get_response abrufbar. Ein fehlender optionaler Revisionswert im Kurzformat wird vor einer Änderung über get_state ermittelt.

Eine vorhandene Interaktions-ID ersetzt keine Zugriffsprüfung. Der Host prüft bei jedem Aufruf die Verbindung. Nach einer expliziten Übergabe darf der neue Besitzer nur die übertragenen Rechte nutzen. Jede Antwort wird an die gezeigte version gebunden. Änderungen der Inhaltsfassung erfordern eine erneute Bestätigung. Ein Fensterwechsel ohne Änderung des Inhalts darf keine zweite Übermittlung erzeugen.

## Wiederverwendbare Komponenten

Die optionale Erweiterung define_component prüft oder speichert deklarative Definitionen. Der Aufruf erfolgt über den vorhandenen Erstellweg mit content.type component. Für einfache Aufgaben stehen die sechs [Fachkomponenten](komponenten.md) zur Verfügung. Registrierung und Wiederverwendung sind getrennte Absichten mit jeweils eigenem Schlüssel. Der Host ermittelt den erlaubten Katalogbereich aus der Verbindung. Die acht Kernwerkzeuge bleiben unverändert.

## Kernwerkzeuge

| Tool | Eingabe | Ergebnis |
| --- | --- | --- |
| get_capabilities | optionale majorVersion | Stufen, Bibliotheken, Limits, Dokumentationsversion, freigegebene Präferenzen, Anzeige und Provider-Fähigkeiten |
| create_interaction | requestKey, content, optional title, purpose, mode, level, schema, expiresAt, waitMs und Hauptaktion | interactionId, version, state, cursor, optional event und revision |
| update_interaction | requestKey, interactionId, baseVersion, vollständiger Inhalt oder Liste stabiler Bereichs-IDs mit Ersatzinhalt | Entwurfs-ID, Prüfung, danach neue Version oder conflict |
| wait_for_response | interactionId, afterSequence, waitMs | nächstes freigegebenes Ereignis oder pending mit Cursor |
| get_response | interactionId, afterSequence, optional ackThrough | Ereignisse in Reihenfolge, nächster Cursor und bestätigter Stand |
| get_state | interactionId, optional version | freigegebener Zustand, Prüfstatus und Revision, keine lokalen Entwürfe |
| list_interactions | optional state, cursor | eigene sichtbare Interaktionen und Folgeseite |
| close_interaction | requestKey, interactionId, revision, reason aus festem Katalog | geschlossener Stand ohne implizite Zustimmung |

Zusätze sind list_templates(query, scope), get_template(id, version), create_from_template(id, version, data, requestKey) und get_docs(path, majorVersion). Der Prüflauf hat eigene, ausdrücklich freigeschaltete Werkzeuge für Screenshot, Testeingabe und Befund. Keine echten Antworten im Prüfmodus.

### Beispiel für create_interaction

```json
{
  "requestKey": "navigation-1",
  "title": "Navigation auswählen",
  "purpose": "decision",
  "mode": "blocking",
  "level": "quick",
  "content": {
    "type": "choice",
    "options": [
      {"id":"side","label":"Seitenleiste"},
      {"id":"top","label":"Kopfleiste"}
    ],
    "recommendedId": "side"
  },
  "schema": {
    "type":"object",
    "properties":{"variant":{"enum":["side","top"]}},
    "required":["variant"],
    "additionalProperties":false
  }
}
```

Eine Empfehlung ist keine Vorauswahl. Compose verwendet einen typisierten Komponentenbaum mit stabilen IDs. Custom liefert inline HTML oder ein im zugewiesenen Arbeitsbereich aufgelöstes Manifest mit Einstieg, Styles, Skripten und Ressourcen. Keine absoluten Pfade oder externen Schema-Verweise.

### Beispiel für das nächste Ereignis

```json
{
  "contract": 1,
  "interactionId": "i7",
  "version": 2,
  "sequence": 4,
  "eventId": "e4",
  "kind": "answer",
  "payload": {"variant":"side"}
}
```

Das Ergebnis steht in structuredContent und inhaltsgleich als JSON-Text. Varianten des Umschlags sind quiz_result, answer, custom_answer mit text, request mit action und Daten, feedback mit Anker und Kommentar, correction mit supersedes, declined, expired und closed. Nur die strukturierte Antwort unterliegt dem optionalen Nutzschema. Eigener Text erfüllt keine erforderliche Auswahl und löst keine automatische Workflow-Freigabe aus.

Der Empfänger bestätigt nur zusammenhängend erhaltene Sequenzen über ackThrough. Abruf ist wiederholbar. Auch ein leerer Abruf darf den Cursor nicht über ungelesene Ereignisse setzen. Blocking ist eine Arbeitsanweisung für den Agenten. Ohne waitMs liefert create sofort eine ID. Bei kurzem Warten kann das erste Ereignis direkt mitkommen. wait ist begrenzt und abbrechbar. pending beendet keine Frage. Kein enges Polling. Ohne Push nach einer Wartefrist später abrufen. Eine explizite Ablaufzeit prüft der Hauptprozess auch beim Neustart.

## SDK im Gast

```js
const context = await minimap.context()
minimap.on('viewport', resize)
minimap.on('theme', applyTheme)
await minimap.saveState({ step: 2, variant: 'side' })
await minimap.request({ action: 'refine', variant: 'side' })
await minimap.submit({ variant: 'side' })
```

Die letzten zwei Zeilen zeigen getrennte Nutzeraktionen. saveState speichert nur lokal, restoreState liest den eigenen Checkpoint. submit und request legen dem Host eine Aktion vor. Nur eine passende vertrauenswürdige Nutzerbestätigung darf sie senden. Der App-Rahmen kann eine vorab bereitgestellte Auswahl direkt bestätigen. Programmatische Aufrufe ohne Freigabe erzeugen höchstens einen Vorschlag. Das SDK meldet saved, pending, delivered oder einen geschlossenen Fehlergrund. on liefert eine Abmeldefunktion. Live-Freigabe umfasst nur vereinbarte Felder und endet bei Widerruf oder Versionswechsel. `minimap.response(id)` (Ticket 35) gibt die Antwort auf die im Inhalt genannte Anfrage `id`, die der Host nach Freigabe vor dem Laden abrief: `{ ok: true, status, format, body, stale }` oder `{ ok: false, reason }`.

## Prüffälle

Valibot prüft jede äußere Nachricht, das Nutzschema nur einen begrenzten, lokal auswertbaren JSON-Schema-Umfang. Erlaubte Schlüssel und Limits veröffentlicht get_capabilities. Ungültige Schemata werden bei Erstellung abgewiesen. Fehlergründe sind invalid_input, unsupported, unauthorized, unavailable, conflict, expired, closed, limit_exceeded und check_failed. Fachliche Fehler als Tool-Fehler, Protokollfehler auf JSON-RPC-Ebene. Tests umfassen ungültige IDs, fehlende Rechte, wiederholte Übertragung, veraltete Version, getrennte Sessions und Abbruch ohne Nutzerentscheidung.


## Erweiterung für geführte Entscheidungen, Quiz und Berichte

Die acht Kernwerkzeuge bleiben der Transport. get_capabilities nennt unterstützte Zwecke und Inhaltstypen. purpose beschreibt die Nutzeraufgabe, mode das Warten des Agenten und level die Darstellung. Fehlt purpose bei bisherigen v1-Auswahlfragen, gilt decision. Nicht unterstützte Typen führen zu unsupported und einer geeigneten Textalternative im Gespräch.

| purpose | Inhalt | Explizit freigegebenes Ergebnis |
| --- | --- | --- |
| decision | Fragen mit questionId, optionId, Voraussetzungen, Pflichtstatus und Empfehlung | answer mit aktiven Antworten, Kommentaren und offenen optionalen Punkten. Eine Rechercheanfrage verwendet request. |
| quiz | quizId, Version, Aufgaben mit IDs, Lernziel, Bewertung und Freigabeoptionen; optional Lernziele, Schwierigkeitsgrad, Pool und Zeitgrenze (32) | quiz_result mit attemptId, Version, Freigabeumfang und ausschließlich freigegebenen Feldern; request quiz_objection mit Fassung, Aufgabe und Beleg (32) |
| report | reportId, revision, Befunde mit findingId, Quellen mit sourceId, Prüfstatus und Vergleichsbasis | request mit reportId, revision, ausgewählten findingIds und gewünschter Folgeaktion |

Ein Quiz oder Bericht ist standardmäßig informational. Reines Lesen, Filtern, Üben, Prüfen und Wiederholen erzeugt keine Übertragung. Wenn der Agent tatsächlich eine Entscheidung braucht, verknüpft er eine eigene Frage mit dem Befund. Diese ist der einzige Zählerbeitrag. Der Host prüft Ziel, Besitz und aktuelle Version vor der Aufnahme in die Outbox.

Beispiel für die freigegebene Nutzlast eines Quizversuchs im Ereignis quiz_result.

```json
{"quizId":"session-basics","quizVersion":1,"attemptId":"try-2","scope":"aggregate","score":3,"possible":4}
```

Die Variante aggregate enthält keine Lösungsschlüssel, Einzelantworten, Hinweise oder Zeitverläufe. Bei scope selected sind nur bestätigte Aufgaben-IDs und Antworten erlaubt. Der Host erstellt den Umschlag aus dem geprüften lokalen Zustand. get_state, Diagnose, Exporte und Live-Übertragung dürfen diese Grenze nicht umgehen. Der lokale Schlüssel ist für Lernzwecke sichtbar und kein Sicherheitsmerkmal.

Bedingungen referenzieren stabile IDs und erlaubte Vergleichsoperatoren. Keine frei ausführbaren Ausdrücke im Datenvertrag. Beim Veröffentlichen unbekannte Ziele, Zyklen, unerreichbare Pflichtaufgaben, widersprüchliche Lösungen, ungültige Gewichte und fehlende Quellenkennzeichnung ablehnen. Bei Änderung der Voraussetzungen alle abhängigen Zweige neu bewerten. Der Controller berechnet die aktive Menge vor Bewertung und Versand erneut. Eine alte Revision ergibt conflict. Ein doppelter Abschluss mit derselben Ereignis-ID löst keinen zweiten Versuch oder Auftrag aus.

## Dev-Browser

Die [optionale Browserfunktion](dev-browser.md) ergänzt die Interaktionswerkzeuge. open_dev_browser bindet die Ansicht an den aktuellen Prototyp. Die Freigabe zum Testen bleibt eine eigene, zeitlich begrenzte Entscheidung. Das lokale Werkzeug minimap-dev-preview ist ein separat startbarer Prototyp. In der App bleibt das Design Studio für die Prüfung zuständig.

Die [Werkzeugmatrix](dev-browser.md#werkzeugmatrix) trennt Öffnungsrecht, befristete Prüfaktionen und die ausdrückliche Freigabe einer Rückmeldung. Für die App gelten die vorhandenen Studio-Schemas und Belegregeln.

# Die Markierungsregel mit CLI und MCP untersuchen

Die [Operationsliste](../../src/shared/studio/ecs-operations.ts) definiert Namen, Eingaben, Ausgabeprüfung, Version und Handler. Die CLI im Programm der App und der vorhandene [Studio-MCP-Server](../../src/shared/studio/studio-mcp.ts) verwenden denselben Auswerter. Der Server bleibt der vorhandene stdio-Server `studio` mit `--minimap-mcp-server=studio`. Die öffentlichen Operationen benötigen kein sichtbares Fenster, keine Session und kein Projekt.

| Kennung | CLI nach `minimap ecs` | MCP | Wirkung |
| --- | --- | --- | --- |
| ecs.list | list | ecs_list | Öffentliche Komponente und System aus dem Register auflisten |
| ecs.inspect | inspect | ecs_inspect | Standardtabelle, eigene Kopie oder Komponente `studio:candidate` ansehen |
| ecs.edit | edit | ecs_edit | Kopie mit geändertem Mindestabstand und nächster Revision zurückgeben |
| ecs.simulate | simulate | ecs_simulate | Punkte und Schlüsselstatus auswerten |
| ecs.explain | explain | ecs_explain | Dieselbe Entscheidung mit Trefferzeile und Spur erklären |
| ecs.replay | replay | ecs_replay | Gespeicherte Eingaben gegen die gespeicherte Entscheidung prüfen |

## Beispiel

```sh
minimap ecs inspect
minimap ecs explain '{"version":1,"top":95,"second":64,"keyed":true}'
minimap ecs edit '{"expectedRevision":0,"gap":32}'
```

Die erste Erklärung liefert `attached`. Das Ergebnis von `edit` enthält `source` mit `revision` und dem serialisierten `draft`. Dieses Objekt im nächsten Aufruf als `source` neben den drei Eingaben übergeben. Dasselbe Beispiel ergibt jetzt `ambiguous`. Eine Änderung mit falscher `expectedRevision` liefert `conflict`. Bei nur einem Treffer ist `second` ausdrücklich `null`. Für die Wiedergabe enthält das Feld `record` die Studio-Prüfspur als JSON-Text.

Die CLI nimmt höchstens ein JSON-Argument und liefert ein Objekt mit `ok` und `result` oder einen geschlossenen `reason` mit Exitcode 1. Keine Geheimnisse in Kommandozeilen übergeben. MCP nutzt das normale Textformat des Studio-Servers und markiert Ablehnungen als Fehler. Der fachliche Erfolgswert ist identisch. Die Eingaben sind auf die eingebauten Definitionen und mitgelieferte Daten begrenzt. Es gibt keinen Dateizugriff. Die Revisionsprüfung gilt nur gegen die mitgelieferte Kopie. Sie ist keine Schreibfreigabe für ein Projekt. Der Aufruf ändert weder aktive Regeln noch die MCP-Konfiguration.

## Übergang zu #280

Stand der Prüfung ist [c25b1897](https://github.com/MichaelKayos/Minimap/tree/c25b1897/src/shared/agent-api). Der Entwurf bleibt separat. Nach seiner Abnahme wie folgt anbinden.

1. In `src/shared/agent-api/catalog.ts` die Deskriptoren aus `ecsOperations` in den gemeinsamen Katalog aufnehmen. `id`, `input`, `output`, `effect`, `needsApp` und `description` übernehmen. Den Anwendungsfall, die zulässige Zugriffsstufe und die Gründe `invalid`, `conflict`, `mismatch` gemäß `define-operation.ts` ergänzen. Die öffentliche API-Version nach ADR 0034 fortschreiben.
2. In `src/main/agent-api/handlers.ts` den vorhandenen Handler aufrufen. CLI und MCP aus `cli-face.ts` und `mcp-face.ts` erzeugen. Die öffentliche Standalone-CLI beim Umstieg auf dieselben Eingaben abbilden. Für den Studio-Server keine zweite Fachlogik anlegen.
3. Private Modellabfragen und dauerhafte Änderungen bekommen eigene Rechte am Tor. Identität und Umgebung stammen ausschließlich aus der Session oder dem Client-Token. Vor jeder Wirkung Entzug, lokale Zustimmung, Ausgangsrevision und Auftragskennung prüfen. Ohne Freigabe mit Grund antworten. Bei Entzug Abos lösen. Leserechte gestatten keine Aktivierung.
4. Die [Paritätsfälle](../../tests/unit/shared/studio/ecs-operations.test.ts) für beide authentifizierten Zugänge wiederholen. Zwei Clients, fremdes Projekt, widerrufenes Token, fehlendes Fenster und wiederholter Schreibauftrag sind eigene Gegenproben. Bis dahin bleiben die entsprechenden Kriterien in 33, 35 und 62 offen.

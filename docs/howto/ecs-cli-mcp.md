# Die Markierungsregel mit CLI und MCP untersuchen

Die [Operationsliste](../../src/shared/studio/ecs-operations.ts) definiert Namen, Eingaben, Ausgabeprüfung, Version und Auswerter der öffentlichen Regel. Zwei Zugänge verwenden sie:

- Der [Katalog der Agenten-API](#im-katalog-der-agenten-api) mit `minimap ecs …` und dem Server `minimap`. Jeder Aufruf geht durch das Tor.
- Der stdio-Server [`studio`](../../src/shared/studio/studio-mcp.ts) (`--minimap-mcp-server=studio`) mit Werkzeugen `ecs_*` auf mitgelieferten Daten; statt `ecs_edit` heißt es dort `ecs_draft`, siehe [Am Server studio](#am-server-studio).

| Kennung | CLI nach `minimap ecs` | MCP | Wirkung |
| --- | --- | --- | --- |
| ecs.list | list | ecs_list | Öffentliche Komponente und System aus dem Register auflisten |
| ecs.inspect | inspect | ecs_inspect | Standardtabelle, eigene Kopie, Komponente `studio:candidate` oder das Produktmodell ansehen |
| ecs.edit | edit | ecs_edit | Mindestabstand der Kopie im Produktmodell als neue Revision speichern |
| ecs.simulate | simulate | ecs_simulate | Punkte und Schlüsselstatus auswerten |
| ecs.explain | explain | ecs_explain | Dieselbe Entscheidung mit Trefferzeile und Spur erklären |
| ecs.replay | replay | ecs_replay | Gespeicherte Eingaben gegen die gespeicherte Entscheidung prüfen |

## Im Katalog der Agenten-API

Seit studio-ecs/33 und 35 stehen alle sechs Operationen im gemeinsamen Katalog (Definitionen in [ecs.ts](../../src/shared/agent-api/operations/ecs.ts) und [ecs-decision.ts](../../src/shared/agent-api/operations/ecs-decision.ts), Handler in [handlers.ts](../../src/main/agent-api/ecs/handlers.ts) und [decision-handlers.ts](../../src/main/agent-api/ecs/decision-handlers.ts)). Der Server `minimap` bietet sie als Werkzeuge an, jeder Aufruf geht durch das Tor. Die Umgebung kommt aus dem Token, nie aus der Eingabe. Kein Aufruf braucht ein Fenster.

| Kennung | Stufe | Wirkung | Liest aus der App | Eigene Gründe |
| --- | --- | --- | --- | --- |
| ecs.list | Ansicht | lesend | nein | keine |
| ecs.inspect | Sehen | lesend | nur mit `studio:model` | `unavailable`, `model-invalid` |
| ecs.edit | Steuern | schreibend | ja | dazu `revision-changed`, `incompatible-version`, `model-full` |
| ecs.simulate | Ansicht | lesend | nein | keine |
| ecs.explain | Ansicht | lesend | nein | keine |
| ecs.replay | Ansicht | lesend | nein | `record-mismatch` |

- **Ohne laufende App antwortet heute keine Operation:** Das Programm fragt immer die App und gibt sonst `app-not-running`. Dass vier Operationen nichts aus der App lesen (`needsApp: false` im Katalog), ändert daran nichts.
- `ecs.list`, `ecs.simulate`, `ecs.explain`, `ecs.replay` und die öffentlichen Definitionen von `ecs.inspect` antworten mit demselben Auswerter wie der Server `studio`. `ecs.inspect` mit `id: "studio:model"` liest dazu das Produktmodell der Umgebung samt `expected` und aktiver Kopie.
- **`ecs.edit` ist eine andere Operation als `ecs_draft` am Server `studio`:** Sie speichert den Mindestabstand der Kopie als neue Revision im Produktmodell, über denselben Schreibweg wie das Studio. `expected` stammt aus `ecs.inspect` (`null`, solange es kein Modell gibt). Ein wiederholter oder veralteter Auftrag endet mit `revision-changed`, ein schon gespeicherter Wert mit `changed: false`. Beide schreiben nichts. Aktiviert wird nie.
- `ecs.replay` nimmt in `record` die Studio-Prüfspur als JSON-Text. Fällt die Entscheidung heute anders aus, ist der Grund `record-mismatch`.
- Das Modell liefert das Design-Studio als Beitrag `ecsModel` (Port [`EcsModel`](../../src/main/ports/ecs-model.ts)). Ist es aus, antworten Lesen und Ändern des Modells `unavailable`.
- **Ist das Design-Studio aus, bleiben alle sechs Operationen in der Liste:** `ecs.list`, `ecs.simulate`, `ecs.explain` und `ecs.replay` rechnen weiter, `ecs.inspect` zeigt weiter die öffentlichen Definitionen. Das weicht von den Operationen ab, die eine Kern-Erweiterung selbst beiträgt: Sie fehlen dann in der Liste, und ein Aufruf bekommt `extension-off` ([ADR 0047](../adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)). `ecs.*` steht im Katalog des Kerns, ohne Zuordnung zum Studio. Ob es bei der Abweichung bleibt, ist offen ([erweiterungen/83](../../.scratch/erweiterungen/issues/83-design-studio-report-result-als-operation-werkzeug-im-prozes.md)).
- Eine weitere Operation des Fachs folgt [Neue Operation der Agenten-API](neue-operation-der-agenten-api.md).

### Über CLI und MCP

Seit studio-ecs/35 entstehen Befehl und Werkzeug aus dem Katalog. Für denselben Aufrufer (Token je Session oder Client-Token) antworten Tor, `minimap ecs …`, der Server `minimap` über HTTP und über stdio gleich.

```sh
minimap ecs inspect --id studio:model --json
minimap ecs edit --expected '<expected aus inspect>' --gap 32 --json
minimap ecs simulate --top 95 --second null --keyed=true
minimap ecs explain '{"top":95,"second":64,"keyed":true}'
```

Die Anführungszeichen gelten so für POSIX-Shells, ebenso die Beispiele der Hilfe. Unter Windows geben `cmd.exe` und Windows PowerShell 5.1 die `"` im JSON sonst nicht weiter, der Aufruf endet mit `invalid-input` oder, bei der ganzen Eingabe als JSON in `cmd.exe`, mit `unknown-operation`. Dort steht im JSON `\"` statt `"`, in `cmd.exe` außen dazu `"` statt `'`:

```bat
minimap ecs edit --expected "{\"revision\":3,\"version\":\"VERSION\"}" --gap 32 --json
```

```powershell
minimap ecs edit --expected '{\"revision\":3,\"version\":\"VERSION\"}' --gap 32 --json
```

Ein `\"`, das schon im JSON steht, etwa im Entwurf in `source`, wird zu `\\\"`. PowerShell ab 7.3 nimmt die Schreibweise der POSIX-Shells. Diese Formen folgen aus den Regeln, nach denen Windows Argumente zerlegt; auf Windows ausgeführt sind sie nicht.

Statt der Flags nimmt jeder Befehl die ganze Eingabe als ein JSON-Objekt nach dem Verb. Es ist nur eine andere Schreibweise: dieselben Felder, dieselbe Wirkung, dieselben Rechte und Exitcodes. Flags für Felder und JSON zugleich sind `invalid-input`. Bei nur einem Treffer ist `second` ausdrücklich `null`. Sonst darf `second` höchstens so groß wie `top` sein. Beide Punktzahlen haben höchstens eine Nachkommastelle: `95.5` geht, `95.55` ist `invalid-input`. Beide Regeln stehen in der Beschreibung von `simulate` und `explain`, nicht im Schema. Keine Geheimnisse in Kommandozeilen übergeben.

Mit `--json` steht die Hülle `{ apiVersion, ok, result | reason, detail? }` auf stdout, auch bei einem Grund. Der Exitcode folgt der Klasse des Grundes: Eingabe 2, Zugriff 3, App 5, Konflikt 6, sonst 1. Ohne `--json` steht der Wert auf stdout, ein Grund als Wort auf stderr; bei `invalid-input` dahinter Felder, die nicht passen, soweit das Programm sie zuordnen kann. Lässt sich ein Flag nicht lesen, steht nur das erste da; bei fremden oder doppelten Flags und kaputtem JSON steht keines. Diese Prüfung macht das Programm selbst, die Hülle hat dann kein `detail`. Lehnt erst das Tor der App die Eingabe nach dem Schema ab, etwa weil Programm und App verschiedene Fassungen haben, nennt `detail` das Feld als `path` (`/gap`) und die verletzte Regel als `rule` (`out_of_range`); ohne `--json` stehen beide als eigene Zeilen unter dem Wort auf stderr. Bei Regeln, die nicht im Schema stehen, wie `second` größer als `top`, kommt `invalid-input` ohne Feld. Form, Grenzen und ein Beispiel je Befehl zeigt `minimap ecs <verb> --help`. Fehlt der Zugriff, kommt sofort `access-pending`; das Programm wartet auf kein Fenster.

Jeder Aufruf braucht die laufende App und ein Token: ohne App `app-not-running` (Exitcode 5), ohne Token `no-caller` (Exitcode 3). In Terminals und Sessions von Minimap ist das Token gesetzt, andere Clients bekommen eines vom Nutzer. Das Programm der App mit `ecs` als erstem Argument ist derselbe Befehl und fragt ebenfalls die laufende App. Unter Linux ohne Display bricht es allerdings mit Exitcode 1 und leerem stdout ab, ohne den Grund zu nennen. Die Anfrage kann die App dann schon erreicht haben: Ein `edit` kann trotz Abbruch gespeichert haben, also danach mit `inspect` nachsehen. Dort das Programm `minimap` nehmen, es ist nicht betroffen, oder `--ozone-platform=headless` ergänzen. Was sich gegenüber der früheren Form ohne App geändert hat, steht unter [Was nicht still brechen darf](../breaking-changes.md#liste-der-brüche).

### Am Server studio

Der Server `studio` bietet Werkzeuge `ecs_*` aus der Operationsliste. Sie rechnen nur auf mitgelieferten Definitionen und übergebenen Werten, ohne Datei, Projekt oder Tor. **`ecs_draft` speichert nichts:** Es nimmt `expectedRevision` und gibt eine Kopie als `source` zurück, die der Aufrufer im nächsten Aufruf wieder übergibt; eine falsche Revision ist `conflict`. Bis zum 25. Dezember 2026 hieß es dort `ecs_edit` wie das speichernde Werkzeug am Server `minimap` ([Bruch](../breaking-changes.md#liste-der-brüche)). Die übrigen fünf heißen an beiden Servern gleich und lesen nur; `ecs_inspect` kennt das Produktmodell (`studio:model`) nur am Server `minimap`.

### Bekannte Grenzen beim Ändern

- **Die Historie füllt sich dauerhaft.** Jede Änderung hängt das ganze Modell als Revision an, alte fallen nie weg, und die Datei ist auf 1 MB begrenzt. Gemessen reichte das bei leerem Modell für 2071 Änderungen, bei 20 kB Inhalt für 49, bei 100 kB für 10 und bei 300 kB für 4. Danach endet jede Änderung mit `model-full`, auch das Speichern im Studio. Abstände darum mit `ecs_simulate` ausprobieren und nur den endgültigen mit `ecs.edit` speichern. Der Entwurf dafür steht in `source` als `{ "revision": 0, "draft": "…" }`; `draft` ist der JSON-Text von `{ "version": 1, "operators": 1, "table": … }`, mit `operators` und `table` aus `ecs.inspect` und dem neuen Abstand in `table.parameters.gap`.
- **Ein offenes Studio erfährt nichts von der Änderung.** Hat der Nutzer dort einen ungespeicherten Entwurf, endet sein nächstes Speichern mit einem Konflikt, auch wenn er etwas anderes geändert hat. Still überschrieben wird nichts, aber der Entwurf lässt sich dann nicht mehr speichern: „Gespeicherten Stand laden“ ersetzt ihn und leert den Rückgängig-Stapel. Vor `ecs.edit` also klären, ob im Studio gerade jemand arbeitet. Die Behebung ist [studio-ecs/67](../../.scratch/studio-ecs/issues/67-entwurf-nach-agentenaenderung.md).

## Prüfweg

```sh
npx vitest run tests/unit/main/agent-api/ecs tests/unit/main/app/face-parity.test.ts tests/unit/main/app/entry.test.ts tests/unit/shared/agent-api tests/unit/main/studio/ecs-model.test.ts
```

Die [Tests am Einstieg](../../tests/unit/main/app/entry.test.ts) halten fest, dass auch das Programm der App das Tor fragt. Die [Tests am Tor](../../tests/unit/main/agent-api/ecs/ecs-handlers.test.ts) vergleichen Katalog und Handler (zur Laufzeit und beim Übersetzen), rufen eine unbekannte Operation, laufen ohne offenes Fenster und wiederholen einen Auftrag nacheinander und gleichzeitig.

Die [Parität der Zugänge](../../tests/unit/main/app/face-parity.test.ts) ruft jede Operation des Kerns über alle vier Zugänge, mit echten Tokens und offenen MCP-Verbindungen: zwei Clients mit verschiedenen Rechten, Widerruf zwischen Abfrage und Aktion (`no-caller`, bei beendeter Session `access-revoked`, nichts geschrieben), Gründe im JSON-Modus. Die Operationen der Interaktionsseiten prüft ihre Erweiterung ebenso unter `tests/unit/main/ipc/plugins/interactions/`.

Grenzen: Die CLI läuft im Test im selben Prozess über eine Tür im Speicher. Das gebaute Programm ist unter Linux nur ohne laufende App probiert (`app-not-running`, `invalid-input`). Der Katalog kennt noch keine Abos; dass ein Widerruf sie beendet, gehört zu agenten-zugriff/38 und 42.

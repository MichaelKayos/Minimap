# Neue Operation der Agenten-API

Eine Operation beantwortet die Frage eines Agenten („Was sieht der Mensch?“), nicht die Frage nach einem Store oder einer Route ([ADR 0034](../adr/0034-agenten-api-nach-anwendungsfaellen.md), Spec `.scratch/agenten-zugriff/specs/agenten-api.md`). Sie steht einmal im Katalog; das Werkzeug des MCP-Servers `minimap` (am Endpunkt und über stdio) und später der Befehl der CLI entstehen daraus. Den Zugriff prüft das Tor, nie der Handler. Überblick in [docs/architecture.md](../architecture.md) unter „Katalog, Register und Gesichter der Agenten-API“.

Beispiel: `view.show` (agenten-zugriff/08), Stufe Ansicht, Wirkung `read`, eigener Grund `no-window`.

## Dateien in dieser Reihenfolge

1. **Katalog** (`src/shared/agent-api/`): eine Datei je Anwendungsfall unter `src/shared/agent-api/operations/`, etwa `see-what-the-human-sees.ts`, mit `defineOperation` aus `define-operation.ts`:
   ```ts
   export const viewShow = defineOperation({
     id: 'view.show',                  // <bereich>.<verb>; MCP-Werkzeug `view_show`, CLI `minimap view show`
     useCase: 'see-what-the-human-sees',
     access: 'view',                   // view | see | control
     effect: 'read',                   // read | navigate | write → Annotationen des Werkzeugs
     needsApp: true,
     input: v.object({ window: v.optional(windowIdSchema) }), // immer ein Objekt
     output: viewSnapshotSchema,
     reasons: ['no-window', 'window-hidden'], // nur die eigenen; die allgemeinen kommen von selbst
     description: 'What the human sees in Minimap right now: …' // englisch, für das Modell
   })
   ```
   Dann in `AGENT_OPERATIONS` (`catalog.ts`) eintragen. Eine neue Operation erhöht die Nebennummer von `AGENT_API_VERSION`; Entfernen oder Umbenennen die Hauptnummer, mit ADR. Ein Grund, der für „nicht da“ steht, kommt in `ABSENT_REASONS` (`define-operation.ts`, Exitcode 4), einer für einen Konflikt (der Stand änderte sich seit dem Lesen, etwa `revision-changed`) in `CONFLICT_REASONS` (Exitcode 6), sonst gilt er als „Sonst“ (1). Jeder Grund braucht ein Wort in `agentCli.reasons` (`src/shared/i18n/de/agent-cli.ts` und `en/`); das prüft `tests/unit/shared/agent-api/cli-face.test.ts`.
2. **Wort des Grundes** für die Überwachung der Einstellungen: jeder neue eigene Grund in `MCP_CALL_REASONS` (`src/shared/mcp/monitor.ts`) und als Wort unter `mcpServer.server.results` in `src/shared/i18n/de/mcp-server.ts` und `src/shared/i18n/en/mcp-server.ts`. Ohne den Eintrag zählt ein abgewiesener Aufruf als `tool-failed`.
3. **Handler** im Register `agentApiHandlers(parts)` (`src/main/agent-api/handlers.ts`), je Anwendungsfall eine Datei unter `src/main/agent-api/<fall>/` (Vorbild `view/handlers.ts`). Fehlt er, scheitert das Übersetzen. Ports des Kerns kommen als Teile der Fabrik herein (`AgentApiHandlerParts`, im Zusammenbau `app/agent-api-wiring.ts`), nicht als Import aus einem anderen Ordner; nur Typen aus Ordnern, die `.fallowrc.main.jsonc` der Zone `agent-api` erlaubt (bisher `view`). Zwei Schritte:
   - `scope({ caller, input })`: worauf die Operation zielt, `{ environment, pageIncluded, userActive? }`, oder ein eigener Grund (`no-window`). Ohne Fenster `callerScope` (Umgebung des Aufrufers). Hier geschieht nichts außer Nachsehen: Der Zugriff ist noch nicht geprüft. Ein eigener Grund geht nur an Aufrufer mit der Stufe in ihrer Umgebung hinaus; ohne sie antwortet das Tor wie für ein Ziel, das es gibt.
   - `run({ caller, input, scope })`: läuft nur mit Zugriff. Gibt `{ ok: true, value, text?, images? }` oder `{ reason }` aus den Gründen der Operation zurück. `text` ist die kurze Textfassung neben dem Wert (ohne sie der Wert als JSON), `images` gehen als Inhalt `image` hinaus. Ein Wurf oder ein Wert, der nicht zum Ausgabeschema passt, wird `operation-failed`.
   - **Mit Bild** (Vorbild `view.capture`, agenten-zugriff/09): `image: true` in der Operation; die CLI verlangt dann `--out <datei>|-` und schreibt das Bild dorthin. Im Ausgabeschema stehen nur Format und Maße (`imageInfoSchema` aus `src/shared/agent-api/image.ts`), die Bytes gibt `imageAnswer` (`src/main/agent-api/images.ts`) als `images` daneben, mit `reply-too-large` über der Obergrenze. Bytes nie im Wert.
4. Nichts am Server: Werkzeugliste, Schemas, Annotationen, Hülle `{ apiVersion, ok, result | reason }` und Obergrenze kommen aus `src/shared/agent-api/mcp-face.ts`.

Dateien ohne Tests: 2 bis 3 (Katalog, Handler; mit eigenen Gründen dazu Überwachung und Wörter).

## Tests

- Katalog: Kennung, Schemas und Gründe in `tests/unit/shared/agent-api/` (Vorbild `define-operation.test.ts`, `mcp-face.test.ts`).
- Handler: `scope` und `run` mit Fakes der Ports, dann durch das Tor wie in `tests/unit/main/agent-api/gate.test.ts`: mit Zugriff der Wert, ohne Zugriff läuft `run` nie (ein Fake des Registers mit `{ reason: 'access-pending', askable: false }`).
- Gesicht: ein Aufruf mit dem Client des MCP-SDK gegen den echten HTTP-Host wie in `tests/unit/main/agent-api/mcp-server.test.ts`. Der Client prüft `structuredContent` gegen das `outputSchema`, auch bei Gründen.
- Beispielkatalog für Tests ohne Fach: `tests/support/agent-api-example.ts`.

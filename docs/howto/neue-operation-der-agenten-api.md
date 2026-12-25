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
     effect: 'read',                   // read | navigate | write → Annotationen des Werkzeugs; `idempotent: false`, wenn ein zweiter Aufruf weiterwirkt
     needsApp: true,
     input: v.object({ window: v.optional(windowIdSchema) }), // immer ein Objekt
     output: viewSnapshotSchema,
     reasons: { 'no-window': 'absent', 'window-hidden': 'absent' }, // nur die eigenen, je mit Klasse; die allgemeinen kommen von selbst
     description: 'What the human sees in Minimap right now: …' // englisch, für das Modell
     // example: { … } // freiwillig: gültige Eingabe, die `minimap <bereich> <verb> --help` als Aufruf zeigt
   })
   ```
   Dann der Eintrag in `KERNEL_OPERATIONS` (`src/shared/agent-api/kernel-operations.ts`); seine Stelle ist die in `tools/list`. Eine Operation einer Kern-Erweiterung steht dort nicht, siehe unten. Eine neue Operation erhöht die Nebennummer von `AGENT_API_VERSION`; Entfernen oder Umbenennen die Hauptnummer, mit ADR.
   - **Klasse eines Grundes:** `absent` (nicht da, Exitcode 4), `conflict` (der Stand hat sich geändert, 6) oder `other` (1). Exitcode, Schema der Antwort und die Gründe der Überwachung folgen daraus. Derselbe Grund hat im ganzen Katalog eine Klasse, sonst scheitert das Laden. `not-found` und `revision-changed` nimmst du aus `COMMON_REASONS`.
2. **Wort des Grundes** in `src/shared/i18n/de/agent-reasons.ts` und `en/agent-reasons.ts`: eine Tabelle für CLI und Einstellungen › MCP-Server. Fehlt eines, scheitert das Übersetzen.
3. **Handler** im Register `agentApiHandlers(parts)` (`src/main/agent-api/handlers.ts`), je Anwendungsfall eine Datei unter `src/main/agent-api/<fall>/` (Vorbild `view/handlers.ts`). Fehlt er, scheitert das Übersetzen. Ports des Kerns kommen als Teile der Fabrik herein (`AgentApiHandlerParts`, im Zusammenbau `app/agent-api-wiring.ts`), nicht als Import aus einem anderen Ordner; nur Typen aus Ordnern, die `.fallowrc.main.jsonc` der Zone `agent-api` erlaubt (bisher `view`). Zwei Schritte:
   - `scope({ caller, input, signal })`: worauf die Operation zielt, `{ environment, pageIncluded, userActive? }`, oder ein eigener Grund (`no-window`). Ohne Fenster `callerScope` (Umgebung des Aufrufers). Hier geschieht nichts außer Nachsehen: Der Zugriff ist noch nicht geprüft. Ein eigener Grund geht nur an Aufrufer mit der Stufe in ihrer Umgebung hinaus; ohne sie antwortet das Tor wie für ein Ziel, das es gibt.
   - `run({ caller, input, signal, scope })`: läuft nur mit Zugriff. Gibt `{ ok: true, value, text?, images? }` oder `{ reason, detail? }` aus den Gründen der Operation zurück. `text` ist die kurze Textfassung neben dem Wert (ohne sie der Wert als JSON), `images` gehen als Inhalt `image` hinaus. Ein Wurf oder ein Wert, der nicht zum Ausgabeschema passt, wird `operation-failed`.
   - **Einzelheit** (agenten-zugriff/30): Neben dem Grund kann `run` (und `scope`) ein `detail` nennen, was zu korrigieren ist: `path` (JSON-Pointer), `rule` (`INPUT_RULES`), `docs`, `check` (`src/shared/agent-api/refusal-detail.ts`); nie den gesendeten Wert. Bei `invalid-input` setzt das Tor `path` und `rule` selbst; `docsFor` in der Operation nennt dazu den Abschnitt der Dokumentation (`docs`).
   - **Wartet sie** (agenten-zugriff/30): `longestWaitMs` in der Operation; der Client der Tür wartet länger. Beide Funktionen bekommen `signal`: Es bricht ab, wenn der Client den Aufruf abbricht oder die Verbindung schließt. Ein wartender Handler endet dann.
   - **Mit Bild** (Vorbild `view.capture`, agenten-zugriff/09): `image: true` in der Operation; die CLI verlangt dann `--out <datei>|-` und schreibt das Bild dorthin. Im Ausgabeschema stehen nur Format und Maße (`imageInfoSchema` aus `src/shared/agent-api/image.ts`), die Bytes gibt `imageAnswer` (`src/main/agent-api/images.ts`) als `images` daneben, mit `reply-too-large` über der Obergrenze. Bytes nie im Wert.
4. Nichts am Server: Werkzeugliste, Schemas, Annotationen, Hülle `{ apiVersion, ok, result | reason, detail? }` und Obergrenze kommen aus `src/shared/agent-api/mcp-face.ts`. Ist das abgeleitete Schema der Eingabe zu groß, nennt die Operation ein eigenes (`publishedInput`, fest oder als Funktion des abgeleiteten); geprüft wird immer mit `input`.

Dateien ohne Tests: 2 bis 3 (Katalog, Handler; mit eigenen Gründen dazu die Wörter).

## Operation einer Kern-Erweiterung (agenten-zugriff/24)

Gehört die Operation zu einer Kern-Erweiterung, nennt nur sie sie ([ADR 0047](../adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)); keine Datei des Kerns ändert sich. `AGENT_OPERATIONS` (`src/shared/agent-api/catalog.ts`) ist die Vereinigung.

1. **Daten** (`definePlugin`): `operations: [...]` mit `defineOperation`, Kennung `<id der Erweiterung>.<verb>` (sonst scheitert das Übersetzen), dazu `reasonWords: (m) => ({ '<grund>': m.… })` mit einem Wort je eigenem Grund aus dem eigenen Katalog. Große Schemas gehören in eine eigene Datei, die erst `<id>/contract.ts` anhängt (Vorbild `interactions`): `corePlugins` lädt der Einstieg der Oberfläche (`npm run budget`).
2. **Haupt-Teil** (`defineMainPlugin`): `operations: ({ provided }) => ({ '<id>.<verb>': { scope, run } })`, je Operation ein Handler, sonst scheitert das Übersetzen. Der erste Aufruf startet die Erweiterung, `tools/list` nicht.
3. **Wahl je Ordner**, falls es sie gibt: `operationsOn: { enabled(core, environment), onChange(core, listener) }`. Beide lesen nur Teile des Kerns (`core`), weil sie vor dem Start gefragt werden. `instructions(core, environment)` gibt einen Satz für die Anweisung des Servers `minimap` über stdio.
4. **Nur eigene Läufe**: `callers: 'own-runs'`, wenn die Operation einen Lauf braucht, den Minimap führt. Andere sehen sie nicht und bekommen `no-access`, ohne Anfrage an den Nutzer.

Ist die Erweiterung aus, global oder für die Umgebung des Aufrufers, fehlt die Operation in `tools/list` und in der Übersicht der CLI, und ein Aufruf bekommt `extension-off`. Laufende MCP-Sitzungen bekommen `tools/list_changed`.

## Tests

- Katalog: Kennung, Schemas und Gründe in `tests/unit/shared/agent-api/` (Vorbild `define-operation.test.ts`, `mcp-face.test.ts`).
- Handler: `scope` und `run` mit Fakes der Ports, dann durch das Tor wie in `tests/unit/main/agent-api/gate.test.ts`: mit Zugriff der Wert, ohne Zugriff läuft `run` nie (ein Fake des Registers mit `{ reason: 'access-pending', askable: false }`).
- Gesicht: ein Aufruf mit dem Client des MCP-SDK gegen den echten HTTP-Host wie in `tests/unit/main/agent-api/mcp-server.test.ts`. Der Client prüft `structuredContent` gegen das `outputSchema`, auch bei Gründen.
- Erweiterung: an, global aus und aus für einen Ordner wie in `tests/unit/main/app/contributed-operations.test.ts`; Probe `tests/support/operation-probe.ts`.
- Beispielkatalog für Tests ohne Fach: `tests/support/agent-api-example.ts`.

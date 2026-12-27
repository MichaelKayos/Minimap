/**
 * `session-tools` (Haupt, viele Anbieter, vorerst nur Kern; erweiterungen/32, Entscheidung 7): ein Werkzeugsatz für
 * den ersten Start einer Session, die Minimap startet. Der Kern fragt beim Start alle Anbieter in der Folge der Liste
 * (`sessionToolsFor` in `src/main/sessions/start-tools.ts`) und kennt keinen Werkzeugsatz beim Namen: Den Server, die
 * Datei für `--mcp-config` und die erlaubten Werkzeuge nennt der Anbieter in seiner Antwort. Ohne Anbieter, mit
 * `unavailable` oder einem Wurf fehlt dieser Werkzeugsatz, und die Session startet trotzdem.
 *
 * - `start({ environment, root, start })`: die Konfiguration oder `undefined`, wenn der Werkzeugsatz für diesen Start
 *   nicht gilt. `start` sind die Felder des Starts, aus denen ein Anbieter das liest (`studio`, `extension`).
 * - `bind({ config, sessionId })`: Der Start gelang, die Session hat ihre Kennung; `config` ist die Datei aus `start`.
 * - `cancel({ config })`: Der Start scheiterte; den vorbereiteten Zugang verwerfen.
 * - `wake({ sessionId })`: vor dem Fortsetzen einer Session (etwa ein neues Token, design-studio/24).
 *
 * Wer einen Schritt nicht braucht, antwortet `{ value: undefined }`. Anbieter: `extension-development` (Werkzeugsatz
 * „extensions“), das Studio folgt in erweiterungen/36. Alle Methoden sind asynchron, damit eine spätere Öffnung für
 * Nutzer-Erweiterungen über den Host (erweiterungen/35) nur die Zeile in `./names.ts` ändert (eigene Entscheidung).
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../brands'
import { MAX_PATH } from '../contract/values'
import { extensionTarget } from '../extension-tools/tools'
import { defineCapability, method } from './define'

const absolute = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH), v.brand('AbsolutePath'))
const configPath = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH))

/** Die Felder des Starts, aus denen ein Anbieter liest, ob sein Werkzeugsatz gilt. */
const sessionStartSchema = v.object({
  /** Das Studio startet die Session (design-studio/24). */
  studio: v.optional(v.boolean()),
  /** Die Session baut eine Erweiterung (erweiterungen/17). */
  extension: v.optional(extensionTarget)
})

/** Was ein Anbieter für einen Start gibt: sein MCP-Server, die Datei für `--mcp-config` und die erlaubten Werkzeuge. */
const sessionToolConfigSchema = v.object({
  server: v.pipe(v.string(), v.regex(/^[a-z][a-z0-9-]{0,63}$/)),
  config: configPath,
  allowedTools: v.pipe(v.array(v.pipe(v.string(), v.regex(/^mcp__[a-z0-9_-]+__[a-z0-9_]+$/))), v.maxLength(64))
})
export type SessionToolConfig = v.InferOutput<typeof sessionToolConfigSchema>

export const sessionTools = defineCapability({
  name: 'session-tools',
  rule: 'many',
  main: {
    methods: {
      start: method({
        input: v.object({ environment: absolute, root: absolute, start: sessionStartSchema }),
        output: v.optional(sessionToolConfigSchema),
        reasons: [],
        sync: false
      }),
      bind: method({
        input: v.object({ config: configPath, sessionId: sessionIdSchema }),
        output: v.undefined(),
        reasons: [],
        sync: false
      }),
      cancel: method({ input: v.object({ config: configPath }), output: v.undefined(), reasons: [], sync: false }),
      wake: method({ input: v.object({ sessionId: sessionIdSchema }), output: v.undefined(), reasons: [], sync: false })
    }
  }
})

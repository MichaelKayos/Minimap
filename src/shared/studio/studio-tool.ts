/**
 * Das Studio-Werkzeug `report_result` (design-studio/24, N4, S4, S10, Spike 06
 * §3): Gründe der Abweisung als geschlossene Menge, die Eingabe als
 * Valibot-Schema, die Nachrichten zwischen MCP-Prozess und Gateway, die Datei
 * für `--mcp-config` und die Schalter für `claude`. Rein, ohne Dateisystem.
 *
 * Die Autorität ist die Verbindung, über die der MCP-Prozess sein Token einmal
 * eingelöst hat; eine `sessionId` in der Eingabe wird nur abgeglichen.
 */
import * as v from 'valibot'
import { containsPath, type PathPlatform } from '../path-containment'
import { MAX_AGENT_FIELD } from './handoff-result'
import { CHECK_TOOL_NAMES } from './check-tab'
import { MAX_HANDOFF_ITEMS } from './handoff'
import { isStudioId } from './ids'
import { STUDIO_REFUSALS, type StudioRefusal } from './studio-refusal'

/** Der Name des MCP-Servers in der Konfiguration und im Werkzeugnamen. */
const STUDIO_SERVER = 'studio'
export const REPORT_RESULT = 'report_result'
/** So heißt das Werkzeug für `--allowedTools`. */
export const REPORT_RESULT_TOOL = `mcp__${STUDIO_SERVER}__${REPORT_RESULT}`

/** Variablen, über die der MCP-Prozess Pipe und Token erfährt. Das Token löscht er nach dem Einlösen. */
export const STUDIO_PIPE_VARIABLE = 'MINIMAP_STUDIO_PIPE'
export const STUDIO_TOKEN_VARIABLE = 'MINIMAP_STUDIO_TOKEN'

/** So lange gilt ein Token, bis es eingelöst sein muss (Spike 06 §3.1). */
export const REDEEM_WINDOW_MS = 15 * 60_000

/** Wie `claude` den MCP-Prozess startet. */
export interface StudioServerCommand {
  command: string
  args: string[]
  env: Readonly<Record<string, string>>
}

/** Der Inhalt der Datei für `--mcp-config`: nur der Server „studio“, das Token nur in `env`. */
export function studioMcpConfig(server: StudioServerCommand, pipe: string, token: string): string {
  const config = {
    mcpServers: {
      [STUDIO_SERVER]: {
        type: 'stdio',
        command: server.command,
        args: server.args,
        env: { ...server.env, [STUDIO_PIPE_VARIABLE]: pipe, [STUDIO_TOKEN_VARIABLE]: token }
      }
    }
  }
  return `${JSON.stringify(config, null, 2)}\n`
}

/**
 * Alle Werkzeuge des Servers für `--allowedTools`, einzeln genannt wie gemessen:
 * `report_result` und die des Prüftabs (design-studio/20). Die gespeicherten
 * Optionen einer Session gelten ab dem ersten Start; ob ein Prüftab-Werkzeug
 * etwas darf, entscheidet allein die Freigabe am Gateway.
 */
const STUDIO_TOOLS = [REPORT_RESULT_TOOL, ...CHECK_TOOL_NAMES.map((name) => `mcp__${STUDIO_SERVER}__${name}`)]

/**
 * Die Schalter für den ersten Start einer Session, die das Studio startet
 * (Spike 06 §2.3): nur dieser Server, nur seine Werkzeuge. Beim Fortsetzen
 * fehlen sie; mit ihnen entstünde eine Kopie.
 */
export function studioStartArguments(configPath: string): string[] {
  return ['--mcp-config', configPath, '--strict-mcp-config', '--allowedTools', ...STUDIO_TOOLS]
}

const idOf = (prefix: 'ho' | 'an') =>
  v.pipe(
    v.string(),
    v.check((value) => isStudioId(prefix, value))
  )

const line = (max: number) =>
  v.pipe(
    v.string(),
    v.transform((text) => text.replace(/\s+/g, ' ').trim()),
    v.maxLength(max)
  )
const filled = (max: number) => v.pipe(line(max), v.nonEmpty())

/**
 * Was der Agent je Rückmeldung meldet: Auftrag, Rückmeldung, Änderung, Dateien,
 * offene Punkte und was er geprüft hat. Ob die App das geprüft hat, steht nie
 * hier (N4): ohne Prüftab-Freigabe „nicht geprüft“.
 */
export const reportResultSchema = v.object({
  sessionId: v.optional(v.pipe(v.string(), v.maxLength(200))),
  task: idOf('ho'),
  feedback: idOf('an'),
  change: filled(MAX_AGENT_FIELD),
  files: v.optional(v.pipe(v.array(filled(1000)), v.maxLength(100))),
  openPoints: v.optional(v.pipe(v.array(filled(MAX_AGENT_FIELD)), v.maxLength(MAX_HANDOFF_ITEMS * 5))),
  check: v.optional(line(MAX_AGENT_FIELD))
})
export type ReportResultInput = v.InferOutput<typeof reportResultSchema>

/** Das Schema für `tools/list`, von Hand wie `reportResultSchema`. */
export const reportResultInputSchema = {
  type: 'object',
  properties: {
    sessionId: { type: 'string', description: 'Your own session ID, if you know it. Only compared, never trusted.' },
    task: { type: 'string', description: 'The request ID from the request file, like ho-….' },
    feedback: { type: 'string', description: 'The note ID this result is for, like an-….' },
    change: { type: 'string', description: 'What you changed for this note.' },
    files: { type: 'array', items: { type: 'string' }, description: 'Files you changed, relative to your folder.' },
    openPoints: { type: 'array', items: { type: 'string' }, description: 'What is still open.' },
    check: { type: 'string', description: 'How you checked your change.' }
  },
  required: ['task', 'feedback', 'change'],
  additionalProperties: false
} as const

/** Die Nachrichten des MCP-Prozesses an das Gateway, eine je Zeile. */
export const pipeRequestSchema = v.variant('op', [
  v.object({
    id: v.number(),
    op: v.literal('redeem'),
    token: v.pipe(v.string(), v.maxLength(200)),
    pid: v.number(),
    ppid: v.number(),
    cwd: v.pipe(v.string(), v.maxLength(4000))
  }),
  v.object({ id: v.number(), op: v.literal('call'), tool: v.pipe(v.string(), v.maxLength(200)), input: v.unknown() })
])

/** Die Antwort des Gateways; `id` wie in der Anfrage, `null` bei einer unlesbaren Zeile. */
export type PipeReply = { id: number | null } & ({ ok: true; result?: unknown } | { reason: StudioRefusal })

export const pipeReplySchema = v.union([
  v.object({ id: v.nullable(v.number()), ok: v.literal(true), result: v.optional(v.unknown()) }),
  v.object({ id: v.nullable(v.number()), reason: v.picklist(STUDIO_REFUSALS) })
])

const isAbsolute = (path: string, platform: PathPlatform): boolean =>
  platform === 'win32' ? /^(?:[a-zA-Z]:[\\/]|\\\\|\/\/)/.test(path) : path.startsWith('/')

/**
 * Ob eine Datei aus `report_result` im Ordner `root` liegt: relativ zu ihm
 * oder absolut darin; `..` hinaus und ein Pfad nur relativ zum Laufwerk nicht.
 */
export function fileInside(root: string, file: string, platform: PathPlatform): boolean {
  if (isAbsolute(file, platform)) return containsPath(root, file, platform)
  if (platform === 'win32' && /^[\\/]|^[a-zA-Z]:/.test(file)) return false
  return containsPath(root, `${root}${platform === 'win32' ? '\\' : '/'}${file}`, platform)
}

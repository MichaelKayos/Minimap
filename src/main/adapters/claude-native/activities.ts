import * as v from 'valibot'
import { actionId, subject, type NativeProfile, type tool } from '../../../shared/sessions/native-values'
import { stripVTControlCharacters } from '../../../shared/terminal/vt-control'
import { isSessionServerTool } from '../../../shared/agent-api/session-server'
import { AGENT_API_SERVER } from '../../../shared/agent-api/server-identity'
import { CLAUDE_CHAT_PROFILES, profileText } from '../../../shared/cli-calls/profiles'
import type { CallValues } from '../../../shared/cli-calls/types'
import { INTERACTION_TOOL_NAMES, INTERACTIONS_SERVER } from '../../../shared/interactions/mcp'
import type { ContextReading } from '../../../shared/sessions/native-context-usage'

type Tool = v.InferOutput<typeof tool>
export interface OutputHooks {
  profile: NativeProfile
  shell?: boolean
  /** Die wirksame Abbildung des Profils mit den Abweichungen des Nutzers (cli-aufrufe/29); ohne die Vorgabe. */
  mapping?: CallValues | undefined
  /** Der Turn hat den Server `minimap` der Agenten-API (agenten-zugriff/11): er allein darf im init stehen. */
  agentApi?: boolean
  /** Der Turn hat `minimap` bekommen, das init nennt ihn aber nicht. */
  serverMissing?(): void
  /** Der Lauf hat den Server `minimap-interactions` bekommen; nur dann gelten er und seine Werkzeuge. */
  interactions?: boolean
  /** Mit `interactions`: was das init und die Antwort auf `mcp_set_servers` über den Server sagen (Ticket 10). */
  servers?(outcome: 'connected' | 'missing' | 'refused'): void
  initialized(): void
  quota?(data: unknown): void
  control(data: unknown): void
  activity(item: Tool): void
  /** Überlegung des Modells (native-agent-sessions/56): leerer Text heißt Beginn oder Ende. */
  reasoning?(text: string, redacted?: true): void
  usage?(value: ContextReading | null): void
  /** Der Hauptlauf meldet eine Verdichtung (compact_boundary); vor dem Zurücksetzen der Messung. */
  compacted?(): void
  settled?(actionId: string): void
  denied?(actionId: string): boolean
  result?(): void
}
const initialization = v.object({
  tools: v.array(v.string()),
  apiKeySource: v.optional(v.picklist(['none', 'oauth'])),
  // Jeder Modus, den eine Abbildung setzen kann (cli-aufrufe/29); ob er gilt, entscheidet `expectedMode`.
  permissionMode: v.optional(v.string()),
  mcp_servers: v.optional(v.array(v.unknown()), [])
})
const namedServer = v.object({ name: v.string() })

/** Der Server und ob der Turn ihn bekam: `minimap-interactions` (Interaktionen), `minimap` (Agenten-API). */
function offeredServer(name: string, hooks: OutputHooks | undefined) {
  if (name === INTERACTIONS_SERVER) return hooks?.interactions === true
  return name === AGENT_API_SERVER.name && hooks?.agentApi === true
}

/**
 * Nur Server, die der Turn bekam, jeder höchstens einmal: `minimap-interactions` mit Interaktionen, `minimap` mit der
 * Agenten-API (agenten-zugriff/11), gleich in welchem Zustand verbunden; jeder andere bleibt verboten. Fehlt `minimap`,
 * läuft der Turn weiter (ohne die Werkzeuge der Agenten-API), meldet es aber (`serverMissing`).
 */
function serversAllowed(servers: readonly unknown[], hooks: OutputHooks | undefined) {
  const names = servers.map((server) => (v.is(namedServer, server) ? server.name : ''))
  if (new Set(names).size !== names.length || !names.every((name) => offeredServer(name, hooks))) return false
  if (hooks?.agentApi && !names.includes(AGENT_API_SERVER.name)) hooks.serverMissing?.()
  return true
}
const call = v.object({ id: actionId, name: v.string(), input: v.optional(v.unknown()) })
const file = v.object({ file_path: subject })
const bash = v.object({ command: subject })
const search = v.object({ pattern: subject })
const questions = v.object({ questions: v.array(v.object({ question: subject })) })
const answer = v.object({
  tool_use_id: actionId,
  is_error: v.optional(v.boolean(), false),
  content: v.optional(v.unknown())
})
const denial = v.object({ tool_use_id: actionId, tool_name: v.string() })
const exit = v.pipe(v.number(), v.safeInteger())
const commandOutput = v.object({
  stdout: v.optional(v.string()),
  stderr: v.optional(v.string()),
  interrupted: v.optional(v.boolean()),
  isImage: v.optional(v.boolean()),
  backgroundTaskId: v.optional(v.string()),
  persistedOutputPath: v.optional(v.string()),
  exitCode: v.optional(v.unknown()),
  exit_code: v.optional(v.unknown())
})
type ShellOutput = v.InferOutput<typeof commandOutput>
type Evidence = Pick<Tool, 'output' | 'exitCode'>
const textParts = v.array(v.object({ type: v.literal('text'), text: v.string() }))

/** Die Werkzeuge der Agenten-API (`mcp__minimap__*`) nur, wenn der Lauf den Server bekam (agenten-zugriff/11). */
function permittedTool(name: string, hooks: OutputHooks | undefined, server = false) {
  return isSessionServerTool(name) ? hooks?.agentApi === true : permitted(name, hooks, server)
}
/**
 * Was das Profil des Laufs in der Abbildung des Aufrufkatalogs setzt (cli-aufrufe/28), mit den Abweichungen des
 * Nutzers, wie der Aufruf sie nahm (cli-aufrufe/29); ohne Lauf `read-only`.
 */
function profileValue(hooks: OutputHooks | undefined, entry: string) {
  if (hooks?.mapping) {
    const value = hooks.mapping[entry]
    return typeof value === 'object' && typeof value.value === 'string' ? value.value : undefined
  }
  return profileText(CLAUDE_CHAT_PROFILES, { id: hooks?.profile ?? 'read-only', shell: hooks?.shell === true }, entry)
}

/**
 * Nur die Werkzeuge, die `--tools` des Profils nennt; die von `minimap-interactions` nur, wenn der Lauf den Server
 * bekam und das init ihn nennt (`--allowedTools` im Aufrufweg `claude.chat`).
 */
function permitted(name: string, hooks: OutputHooks | undefined, server: boolean) {
  if (!hooks) return false
  if (INTERACTION_TOOL_NAMES.includes(name)) return server && hooks.interactions === true
  return profileValue(hooks, 'tools')?.split(',').includes(name) ?? false
}

/**
 * Ein Profil ohne Einzelfreigabe gilt nur, wenn die CLI genau diesen Modus meldet.
 * Meldet sie ihn bei einem Profil mit Freigaben, lehnt der Lauf ab statt still ohne Rückfrage zu ändern.
 */
function expectedMode(mode: string | undefined, hooks: OutputHooks | undefined) {
  // Ohne `--permission-mode` (entfernt in der Abbildung) startet die CLI im Modus `default`.
  const expected = profileValue(hooks, 'permission-mode') ?? 'default'
  // Mit Freigaben (`default`) meldet die CLI den Modus auch gar nicht oder als `dontAsk`.
  if (expected === 'default') return mode === undefined || mode === 'default' || mode === 'dontAsk'
  return mode === expected
}

type Described = Pick<Tool, 'action' | 'target' | 'exploration' | 'previewPath'> | undefined

/**
 * Exakter Befehl für den Vergleich mit der Freigabe. Datei- und Antwortinhalte bleiben bei der CLI.
 * Was ein Werkzeug der Agenten-API tut, prüft das Tor; hier zählt nur, dass es lief.
 */
function describeTool(name: string, input: unknown): Described {
  return isSessionServerTool(name) ? { action: 'other', target: name } : describe(name, input)
}
function describe(name: string, input: unknown): Described {
  // Nur der Name: Inhalte einer Interaktion gehören nicht in den Verlauf der Werkzeuge.
  if (INTERACTION_TOOL_NAMES.includes(name)) return { action: 'other', target: name }
  if (name === 'Bash') {
    const parsed = v.safeParse(bash, input)
    if (parsed.success) return { action: 'command', target: parsed.output.command }
    return
  }
  if (name === 'AskUserQuestion') {
    const parsed = v.safeParse(questions, input)
    return { action: 'other', target: parsed.success ? (parsed.output.questions[0]?.question ?? name) : name }
  }
  if (name === 'Glob' || name === 'Grep') {
    const parsed = v.safeParse(search, input)
    if (parsed.success) return { action: 'read', exploration: 'search', target: parsed.output.pattern }
    return
  }
  const parsed = v.safeParse(file, input)
  if (!parsed.success) return
  const target = parsed.output.file_path
  return name === 'Read'
    ? { action: 'read', exploration: 'read', target, previewPath: target }
    : { action: 'file', target }
}

type Entry = { name: string; running?: Tool; done?: boolean; denied?: boolean }

function commandText(output: ShellOutput, content: unknown) {
  if (output.isImage) return ''
  const text = [output.stdout, output.stderr].filter(Boolean).join('\n')
  if (text) return text
  if (typeof content === 'string') return content
  const blocks = v.safeParse(textParts, content)
  return blocks.success ? blocks.output.map((item) => item.text).join('\n') : ''
}

// Die Textausgabe kann selbst „Exit code …“ enthalten. Nur numerische Felder gelten als Beleg.
function commandEvidence(output: ShellOutput, content: unknown): Evidence {
  const evidence: Evidence = {}
  const code = output.exitCode ?? output.exit_code
  if (v.is(exit, code)) evidence.exitCode = code
  const text = stripVTControlCharacters(commandText(output, content))
  if (text)
    evidence.output = { text: text.slice(0, 65536), truncated: text.length > 65536 || !!output.persistedOutputPath }
  return evidence
}

function commandStatus(output: ShellOutput, failed: boolean): Tool['status'] {
  if (output.interrupted) return 'interrupted'
  if (output.backgroundTaskId) return 'unknown'
  return failed ? 'failed' : 'completed'
}

/** Der angefangene Stream-Block kündigt nur die ID an. Erst der vollständige Aufruf enthält das Ziel. */
export function activities(hooks: OutputHooks | undefined) {
  const names = new Set<string>()
  const entries = new Map<string, Entry>()
  let blocked = false
  let lastResult: Tool['status'] | undefined
  function initialize(data: unknown) {
    const parsed = v.safeParse(initialization, data)
    if (!parsed.success || !serversAllowed(parsed.output.mcp_servers, hooks)) return false
    const server = parsed.output.mcp_servers.some(
      (entry) => v.is(namedServer, entry) && entry.name === INTERACTIONS_SERVER
    )
    if (!parsed.output.tools.every((name) => permittedTool(name, hooks, server))) return false
    if (!expectedMode(parsed.output.permissionMode, hooks)) return false
    for (const name of parsed.output.tools) names.add(name)
    return true
  }
  function use(data: unknown, partial: boolean) {
    const parsed = v.safeParse(call, data)
    if (!parsed.success) return false
    const { id, name, input } = parsed.output
    if (!names.has(name)) {
      // Nach einem Profilwechsel kann der Modellkontext noch frühere Werkzeuge nennen.
      blocked = ['Bash', 'Edit', 'Write'].includes(name) && !permittedTool(name, hooks)
      return false
    }
    const entry: Entry = entries.get(id) ?? { name }
    if (entry.name !== name) return false
    entries.set(id, entry)
    if (partial) return true
    const detail = describeTool(name, input)
    if (!detail) return false
    if (entry.running) return entry.running.target === detail.target
    entry.running = {
      ...detail,
      actionId: id,
      status: 'running',
      provenance: detail.action === 'file' ? 'proposal' : 'provider'
    }
    hooks?.activity(entry.running)
    return true
  }
  function finish(entry: Entry, status: Tool['status'], evidence: Evidence = {}) {
    if (!entry.running || !hooks) return false
    if (entry.done) return true
    entry.done = true
    lastResult = status
    const { actionId } = entry.running
    hooks.settled?.(actionId)
    const provenance = status === 'completed' ? 'provider' : entry.running.provenance
    hooks.activity({ ...entry.running, status, provenance, ...evidence })
    return true
  }
  function isDenied(entry: Entry) {
    return entry.denied || (entry.running && hooks?.denied?.(entry.running.actionId))
  }
  function result(data: unknown, rawOutput: unknown) {
    const parsed = v.safeParse(answer, data)
    if (!parsed.success) return false
    const entry = entries.get(parsed.output.tool_use_id)
    if (!entry) return false
    if (isDenied(entry)) return finish(entry, 'declined')
    if (entry.name === 'Bash') {
      const read = v.safeParse(commandOutput, rawOutput)
      const output = read.success ? read.output : {}
      return finish(
        entry,
        commandStatus(output, parsed.output.is_error),
        commandEvidence(output, parsed.output.content)
      )
    }
    return finish(entry, parsed.output.is_error ? 'failed' : 'completed')
  }
  function denied(data: unknown) {
    const parsed = v.safeParse(denial, data)
    if (!parsed.success) return
    const entry = entries.get(parsed.output.tool_use_id)
    if (entry?.name === parsed.output.tool_name) entry.denied = true
  }
  function settle(denials: unknown[], error: boolean) {
    for (const item of denials) denied(item)
    for (const entry of entries.values()) {
      if (entry.done) continue
      if (isDenied(entry)) finish(entry, 'declined')
      else if (error) finish(entry, 'failed')
      else return false
    }
    return true
  }
  return { initialize, use, result, denied, settle, last: () => lastResult, blocked: () => blocked }
}

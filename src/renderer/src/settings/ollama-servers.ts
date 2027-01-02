/**
 * Die reinen Teile der MCP-Server im Eintrag „Ollama“ unter Anbieter (ollama-integration/11, G12, G23): ein Entwurf
 * aus den Feldern des Formulars, geprüft mit dem Schema der Einstellung. Argumente und Variablen
 * stehen im Formular je Zeile, ohne Shell und ohne Quoting.
 *
 * Den Wert einer gespeicherten Variable kennt das Fenster nicht (app-rahmen/133): Ihre Zeile nennt nur den Namen und
 * behält ihn so; `NAME=Wert` setzt einen neuen.
 */
import * as v from 'valibot'
import {
  envOf,
  mcpServerInput,
  type McpServerInput,
  type StoredMcpServer
} from '../../../shared/local-agent/mcp-servers'
import { sameJson } from '../../../shared/interactions/canonical-json'
import type { SecretRef } from '../../../shared/setting-definitions/secret'

export type ServerScope = 'all' | 'folder'

export interface ServerDraft {
  name: string
  scope: ServerScope
  type: StoredMcpServer['transport']['type']
  command: string
  /** Ein Argument je Zeile. */
  args: string
  /** `NAME=Wert` je Zeile, nur `NAME` für eine gespeicherte, deren Wert bleibt. */
  env: string
  /** Die Verweise der gespeicherten Variablen. */
  kept: Readonly<Record<string, SecretRef>>
  url: string
}

export const emptyDraft = (scope: ServerScope): ServerDraft => ({
  name: '',
  scope,
  type: 'stdio',
  command: '',
  args: '',
  env: '',
  kept: {},
  url: ''
})

export function draftOf(server: StoredMcpServer, scope: ServerScope): ServerDraft {
  const { transport } = server
  if (transport.type === 'http') return { ...emptyDraft(scope), name: server.name, type: 'http', url: transport.url }
  const kept = envOf(server)
  return {
    ...emptyDraft(scope),
    name: server.name,
    command: transport.command,
    args: transport.args.join('\n'),
    env: Object.keys(kept).join('\n'),
    kept
  }
}

const lines = (text: string) => text.split('\n').filter((line) => line.trim() !== '')

/** Die Variablen je Zeile; eine Zeile ohne `=` macht den Entwurf ungültig, wenn keine gespeicherte so heißt. */
function variablesOf({ env: text, kept }: ServerDraft): Record<string, string | SecretRef> | undefined {
  const pairs = lines(text).map((line): readonly [string, string | SecretRef] | undefined => {
    const at = line.indexOf('=')
    const name = line.trim()
    if (at < 0) return Object.hasOwn(kept, name) ? [name, kept[name] as SecretRef] : undefined
    return at > 0 ? [line.slice(0, at).trim(), line.slice(at + 1)] : undefined
  })
  return pairs.every((pair) => pair !== undefined) ? Object.fromEntries(pairs) : undefined
}

/** Das Feld des Formulars, das nicht zum Schema passt; eine Variable ohne `=` ist `env`. */
const DRAFT_FIELDS = ['name', 'command', 'args', 'env', 'url'] as const
export type DraftField = (typeof DRAFT_FIELDS)[number]
export type ServerFailure =
  | { reason: 'invalid'; field: DraftField }
  | { reason: 'duplicate' }
  /** Nicht gespeichert: Es gibt keinen Schlüsselbund, oder das Speichern scheiterte. */
  | { reason: 'unavailable' | 'failed' }

/** Das Feld des ersten Fehlers: `name` oder das Feld unter `transport` (`transport.args.2` ist `args`). */
function fieldOf(issues: readonly v.BaseIssue<unknown>[]): DraftField {
  const [head, key] = (v.getDotPath(issues[0]!) ?? '').split('.')
  const field = head === 'transport' ? key : head
  return DRAFT_FIELDS.find((item) => item === field) ?? 'name'
}

/** Der Server aus dem Entwurf, oder `invalid` mit dem Feld, das nicht zum Schema der Einstellung passt. */
export function serverOf(
  draft: ServerDraft
): { value: McpServerInput } | Extract<ServerFailure, { reason: 'invalid' }> {
  const name = draft.name.trim()
  let candidate: unknown
  if (draft.type === 'http') candidate = { name, transport: { type: 'http', url: draft.url.trim() } }
  else {
    const env = variablesOf(draft)
    if (!env) return { reason: 'invalid', field: 'env' }
    const transport = { type: 'stdio', command: draft.command.trim(), args: lines(draft.args) }
    candidate = { name, transport: Object.keys(env).length ? { ...transport, env } : transport }
  }
  const read = v.safeParse(mcpServerInput, candidate)
  return read.success ? { value: read.output } : { reason: 'invalid', field: fieldOf(read.issues) }
}

/** Heißt ein anderer Server der Liste schon so? `replacing` ist der, den `name` ersetzt. */
export const isTaken = (list: readonly { readonly name: string }[], name: string, replacing?: string): boolean =>
  list.some((item) => item.name === name && item.name !== replacing)

/** Ein halb gelungenes Verschieben: Am neuen Ort steht `server` schon, wie ihn der Hauptprozess dort speicherte. */
export interface HalfMove {
  readonly scope: ServerScope
  readonly server: StoredMcpServer
}

/**
 * Der Name des Servers, den `half` in `list` ablegte. Er muss noch genau so dastehen, auch mit denselben Verweisen: Sonst
 * steht dort inzwischen ein anderer.
 */
export const leftByMove = (list: readonly StoredMcpServer[], half: HalfMove): string | undefined =>
  list.find((one) => sameJson(one, half.server))?.name

/** Ein Server in einer Zeile: Befehl mit Argumenten, oder die URL. */
export const serverSummary = (server: StoredMcpServer): string =>
  server.transport.type === 'http'
    ? server.transport.url
    : [server.transport.command, ...server.transport.args].join(' ')

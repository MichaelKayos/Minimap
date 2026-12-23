/**
 * Die Aufrufwege von Codex im Katalog (cli-aufrufe/04, ADR 0045): der App Server je Gespräch (`codex.chat`), die
 * Proben (`--version`, Protokollschema, `--help` je Unterbefehl), das Terminal und das Kontingent, Argument für
 * Argument der heutige Aufruf (`fixtures/cli-aufrufe/codex-*`). Jeder `-c`-Schlüssel ist ein Eintrag `config`, die
 * Parameter von `thread/start` und `turn/start` sind Einträge `rpc`, nur lesend (Q7) und je Profil (Q43): Codex meldet
 * sie zurück, und Minimap prüft die Rückmeldung (`adapters/codex/runtime.ts`).
 */
import { codexSessionServerConfig, type SessionServerCommand } from '../agent-api/session-server'
import type { AbsolutePath } from '../brands'
import { INTERACTION_TOOLS, INTERACTIONS_SERVER, type InteractionsMcpServers } from '../interactions/mcp'
import { CODEX_CHAT_PROFILES, profileValues } from './profiles'
import type { CallEntry, CallPath, CallValue, CallValues, ProfileId } from './types'

/** Was App Server und Proben von der Umgebung erben (Schreibung egal); Anmeldung und API-Schlüssel nie. */
const CODEX_ENVIRONMENT = [
  'PATH',
  'SystemRoot',
  'WINDIR',
  'COMSPEC',
  'PATHEXT',
  'TEMP',
  'TMP',
  'APPDATA',
  'LOCALAPPDATA',
  'USERPROFILE',
  'LANG',
  'LC_ALL'
] as const

const MODEL_PROVIDER = 'openai_chatgpt_plan'

const parsed = (value: CallValue | undefined): unknown =>
  typeof value === 'object' && typeof value.value === 'string' ? JSON.parse(value.value) : undefined

/** Die Parameter von `thread/start` und `thread/resume`; der Thread muss sie so zurückmelden. */
export interface CodexThreadPolicy {
  readonly sandbox: string
  readonly approvalPolicy: string
}

/**
 * `sandbox` und `approvalPolicy` des Threads aus der Abbildung des Profils (`CODEX_CHAT_PROFILES`, Q43); mit aktiver
 * Shell wie der Turn (`codexTurnPolicy`).
 */
export function codexThreadPolicy(profile: ProfileId, shell: boolean): CodexThreadPolicy {
  const own = profileValues(CODEX_CHAT_PROFILES, { id: profile, shell }) ?? {}
  return {
    sandbox: parsed(own['thread-sandbox']) as string,
    approvalPolicy: parsed(own['thread-approval-policy']) as string
  }
}

/** Vorgabe ohne Profil: das Leseprofil ohne Shell (Öffnen eines Gesprächs vor dem ersten Turn). */
export const CODEX_THREAD_POLICY = codexThreadPolicy('read-only', false)

/** Wie Codex den Modus der Sandbox als Richtlinie zurückmeldet; ohne Netz. */
const SANDBOX_ANSWERS: Readonly<Record<string, string>> = {
  'read-only': 'readOnly',
  'workspace-write': 'workspaceWrite'
}

/** Die Rückmeldung, die `bind` (`adapters/codex/runtime.ts`) zu diesen Parametern erwartet. */
export function codexThreadAnswer(policy: CodexThreadPolicy) {
  return {
    approvalPolicy: policy.approvalPolicy,
    sandbox: { type: SANDBOX_ANSWERS[policy.sandbox] ?? policy.sandbox, networkAccess: false }
  }
}

/**
 * `approvalPolicy` und `sandboxPolicy` eines Turns aus der Abbildung des Profils (`CODEX_CHAT_PROFILES`,
 * cli-aufrufe/28); mit aktiver Shell fragt auch das Leseprofil. Schreibt das Profil, dann nur im Arbeitsordner `cwd`.
 */
export function codexTurnPolicy({ profile, cwd }: { profile: ProfileId; cwd: string }, shell: boolean) {
  const own = profileValues(CODEX_CHAT_PROFILES, { id: profile, shell }) ?? {}
  const sandbox = parsed(own['turn-sandbox-policy']) as Record<string, unknown>
  const writes = sandbox['type'] === 'workspaceWrite'
  return {
    approvalPolicy: parsed(own['turn-approval-policy']) as string,
    sandboxPolicy: writes ? { ...sandbox, writableRoots: [cwd] } : sandbox
  }
}

/**
 * Der Wert des Eintrags `thread-config` (`config` in `thread/start` und `thread/resume`, agent-driven-interactions/41): nur dieser Server, jedes seiner Werkzeuge ohne
 * Rückfrage in Codex (die Freigabe liegt in Minimap); das Token steht nur in `env`. Der Eintrag ergänzt die Server
 * aus `config.toml` des Profils, ersetzt sie nicht (Ticket 25); das isolierte Profil unter den App-Daten hat keine.
 * `cwd`: der Ordner der Session, denn das Gateway löst ein Token nur aus einem Ordner der Umgebung ein. Codex 0.175.0
 * startet einen Server ohne `cwd` im Ordner des Threads und hält sich an ein angegebenes (Ticket 25); der Eintrag
 * macht den Start davon unabhängig.
 */
export function codexThreadConfig(
  servers: InteractionsMcpServers,
  cwd: AbsolutePath
): Record<string, unknown> | undefined {
  const entry = servers[INTERACTIONS_SERVER]
  if (!entry) return undefined
  const tools = Object.fromEntries(INTERACTION_TOOLS.map((tool) => [tool, { approval_mode: 'approve' }]))
  return {
    mcp_servers: {
      [INTERACTIONS_SERVER]: {
        command: entry.command,
        args: [...entry.args],
        env: { ...entry.env },
        cwd,
        default_tools_approval_mode: 'approve',
        tools
      }
    }
  }
}

type Label = CallEntry['label']
type Role = CallEntry['role']
const json = (value: unknown): CallValue => ({ value: JSON.stringify(value) })
const absent = 'absent'

const flag = (id: string, label: Label, name: string, role: Role, value: CallValue, help?: false): CallEntry => ({
  id,
  kind: 'flag',
  role,
  name,
  label,
  default: value,
  ...(help === false && { help })
})
type Subcommand = Extract<Label, 'app-server' | 'generate-json-schema'>
/** Ein Unterbefehl ist ein Wort ohne Flag (Art `argument`, wie bei agy); `--help` nennt ihn nicht. */
const words = (name: Subcommand): CallValue => ({ value: [name] })
const subcommand = (name: Subcommand, role: Role, set = true): CallEntry => ({
  id: name,
  kind: 'argument',
  role,
  name,
  label: name,
  default: set ? words(name) : absent,
  help: false
})
const config = (label: Label, name: string, role: Role, value?: unknown): CallEntry => ({
  id: 'config.' + name,
  kind: 'config',
  role,
  name,
  label,
  default: value === undefined ? absent : json(value)
})
const rpc = (id: Label, name: string, role: Role, value?: unknown): CallEntry => ({
  id,
  kind: 'rpc',
  role,
  name,
  label: id,
  default: value === undefined ? absent : json(value)
})
const variable = (id: Label, name: string, secret?: true): CallEntry => ({
  id,
  kind: 'env',
  role: 'protocol',
  name,
  label: id,
  default: absent,
  ...(secret && { secret })
})
const inherit = (value: CallValue): CallEntry => ({
  id: 'environment',
  kind: 'env',
  role: 'protocol',
  name: '*',
  label: 'environment',
  default: value
})
const profileVariables = [variable('codex-home', 'CODEX_HOME', true), variable('access-token', 'ACCESS_TOKEN', true)]

const provider = (label: Label, field: string, role: Role, value: unknown) =>
  config(label, 'model_providers.' + MODEL_PROVIDER + '.' + field, role, value)

/** Der App Server über stdio; `--listen stdio://` ist Protokoll. */
const appServer = [
  subcommand('app-server', 'protocol'),
  flag('listen', 'listen', '--listen', 'protocol', { value: 'stdio://' })
]

/**
 * Die `-c`-Schlüssel des Chats in der Folge von heute: das Modell kommt nur über das Abo (Anbieter mit `ACCESS_TOKEN`),
 * das Token bleibt aus den Befehlen der Shell. `features.shell_tool` folgt dem Nachweis der Freigaben, der Server
 * `minimap` der Session (agenten-zugriff/11).
 */
const chatConfig: CallEntry[] = [
  config('model-provider', 'model_provider', 'protocol', MODEL_PROVIDER),
  config('windows-sandbox', 'windows.sandbox', 'policy', 'unelevated'),
  config('unified-exec', 'features.unified_exec', 'policy', false),
  config('shell-snapshot', 'features.shell_snapshot', 'policy', false),
  config('shell-environment-exclude', 'shell_environment_policy.exclude', 'protocol', [
    'ACCESS_TOKEN',
    'OPENAI_API_KEY',
    'CODEX_API_KEY'
  ]),
  provider('provider-name', 'name', 'protocol', 'ChatGPT plan'),
  provider('provider-base-url', 'base_url', 'protocol', 'https://api.openai.com/v1'),
  provider('provider-env-key', 'env_key', 'protocol', 'ACCESS_TOKEN'),
  provider('provider-wire-api', 'wire_api', 'protocol', 'responses'),
  provider('provider-requires-openai-auth', 'requires_openai_auth', 'protocol', false),
  provider('provider-supports-websockets', 'supports_websockets', 'protocol', false),
  provider('provider-request-max-retries', 'request_max_retries', 'policy', 0),
  provider('provider-stream-max-retries', 'stream_max_retries', 'policy', 0),
  config('shell-tool', 'features.shell_tool', 'call'),
  config('mcp-command', 'mcp_servers.minimap.command', 'call'),
  config('mcp-args', 'mcp_servers.minimap.args', 'call'),
  config('mcp-env-vars', 'mcp_servers.minimap.env_vars', 'call')
]

/** Vorgabe der Turn-Parameter ist das Leseprofil ohne Shell; den Wert je Turn gibt `codexTurnPolicy`. */
const readOnlyTurn = codexTurnPolicy({ profile: 'read-only', cwd: '' }, false)

const chatEntries: CallEntry[] = [
  ...appServer,
  ...chatConfig,
  // Thread und Turn folgen dem Profil (Q43); ohne Profil das Leseprofil.
  rpc('thread-sandbox', 'thread/start.sandbox', 'call', CODEX_THREAD_POLICY.sandbox),
  rpc('thread-approval-policy', 'thread/start.approvalPolicy', 'call', CODEX_THREAD_POLICY.approvalPolicy),
  // Der Server `minimap-interactions` des Threads (agent-driven-interactions/41), nur mit einem Server, der ihn anbietet.
  rpc('thread-config', 'thread/start.config', 'call'),
  rpc('turn-approval-policy', 'turn/start.approvalPolicy', 'call', readOnlyTurn.approvalPolicy),
  rpc('turn-sandbox-policy', 'turn/start.sandboxPolicy', 'call', readOnlyTurn.sandboxPolicy),
  inherit({ value: CODEX_ENVIRONMENT }),
  ...profileVariables,
  // Der MCP-Endpunkt und der Server `minimap` mit Token je Session (`localServer` in `adapters/codex/process.ts`).
  variable('mcp-token', 'MINIMAP_MCP_TOKEN', true),
  variable('mcp-port', 'MINIMAP_MCP_PORT'),
  variable('agent-token', 'MINIMAP_AGENT_TOKEN', true),
  variable('agent-door', 'MINIMAP_AGENT_DOOR')
]

/** Die Proben setzen je Aufruf, was sie fragen: `--version`, das Protokollschema oder `--help` eines Unterbefehls. */
const probeEntries: CallEntry[] = [
  subcommand('app-server', 'call', false),
  subcommand('generate-json-schema', 'call', false),
  flag('out', 'schema-out', '--out', 'call', absent),
  flag('version', 'version', '--version', 'call', absent),
  flag('help', 'help', '--help', 'call', absent),
  inherit({ value: CODEX_ENVIRONMENT }),
  ...profileVariables
]

export const CODEX_PATHS: readonly CallPath[] = [
  // Der Chat bleibt auf Windows x64 begrenzt wie heute.
  {
    id: 'codex.chat',
    provider: 'codex',
    mode: 'pipe',
    input: 'rpc-items',
    systems: ['win32-x64'],
    entries: chatEntries,
    profiles: CODEX_CHAT_PROFILES
  },
  { id: 'codex.probe', provider: 'codex', mode: 'run', entries: probeEntries },
  {
    id: 'codex.terminal',
    provider: 'codex',
    mode: 'terminal',
    input: 'argument',
    // Mit der Umgebung des Systemterminals, ohne die Einstellungen des App Servers; der Prompt nach `--`.
    entries: [inherit('present'), { ...flag('prompt', 'prompt', '--', 'protocol', absent, false), takes: 'input' }]
  },
  // Das Konto bleibt bei der CLI: ganze Umgebung, kein eigenes Profil; die Anfragen gehen auf stdin.
  {
    id: 'codex.quota',
    provider: 'codex',
    mode: 'pipe',
    input: 'rpc-items',
    entries: [...appServer, inherit('present')]
  }
]

/** Die Werte je Start des App Servers: das Shell-Werkzeug nach dem Nachweis, der Server `minimap` der Session. */
export function codexServerValues(shellTool: boolean, minimap?: SessionServerCommand): CallValues {
  const server = minimap ? codexSessionServerConfig(minimap) : {}
  const values: Record<string, CallValue> = { 'config.features.shell_tool': json(shellTool) }
  for (const [name, value] of Object.entries(server)) values['config.' + name] = json(value)
  return values
}

type Probe = 'version' | 'schema' | 'chat-help' | 'terminal-help'
const present = 'present'

/** Was eine Probe fragt; `--help` je Weg für seinen Unterbefehl (Q14: `app-server` für Chat und Kontingent). */
export function codexProbeValues(probe: Probe, out?: string): CallValues {
  if (probe === 'version') return { version: present }
  const appServer = { 'app-server': words('app-server') }
  if (probe === 'schema')
    return { ...appServer, 'generate-json-schema': words('generate-json-schema'), out: { value: out ?? '' } }
  if (probe === 'chat-help') return { ...appServer, help: present }
  return { help: present }
}

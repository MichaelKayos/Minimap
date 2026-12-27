/**
 * Die Aufrufwege von Codex im Katalog (cli-aufrufe/04, ADR 0045): der App Server je Gespräch (`codex.chat`), die
 * Proben (`--version`, Protokollschema, `--help` je Unterbefehl), das Terminal und das Kontingent, Argument für
 * Argument aufgezeichnet (`fixtures/cli-aufrufe/codex-*`), dazu Stand, An- und Abmelden der CLI (mehrere-konten/11). Jeder `-c`-Schlüssel ist ein Eintrag `config`, die
 * Parameter von `thread/start` und `turn/start` sind Einträge `rpc`, nur lesend (Q7) und je Profil (Q43): Codex meldet
 * sie zurück, und Minimap prüft die Rückmeldung (`adapters/codex/runtime.ts`).
 */
import { AGENT_API_SERVER } from '../agent-api/server-identity'
import { codexTerminalServerConfig, type SessionServerCommand } from '../agent-api/session-server'
import type { LoginAction } from '../accounts/login'
import type { AbsolutePath } from '../brands'
import { CODEX_CHAT_PROFILES, profileValues } from './profiles'
import type { CallEntry, CallPath, CallValue, CallValues, ProfileId } from './types'
import { jsonValue as json, placeholder, textValue, variable } from './values'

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

export function parsed(value: CallValue | undefined): unknown {
  const text = textValue(value)
  return text === undefined ? undefined : JSON.parse(text)
}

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
 * Der Wert des Eintrags `thread-config` (`config` in `thread/start` und `thread/resume`): nur der Server `minimap`
 * (agenten-zugriff/27), seine Werkzeuge ohne Rückfrage in Codex, denn ob sie etwas dürfen, entscheidet das Tor. Token
 * und Tür stehen nur in `env`. Codex mischt den Eintrag Schlüssel für Schlüssel mit einem gleichnamigen des Projekts;
 * darum setzt Minimap Befehl, Argumente, `env`, `cwd` und `enabled` selbst (ADR 0047, Nachtrag 8). `cwd`: der Ordner
 * der Session, aus dem ihr Token gilt.
 */
export function codexThreadConfig(
  { server, variables }: { server: SessionServerCommand; variables: Readonly<Record<string, string>> },
  cwd: AbsolutePath
): Record<string, unknown> {
  return {
    mcp_servers: {
      [AGENT_API_SERVER.name]: {
        command: server.command,
        args: [...server.args],
        env: { ...variables },
        cwd,
        enabled: true,
        default_tools_approval_mode: 'approve'
      }
    }
  }
}

type Label = CallEntry['label']
type Role = CallEntry['role']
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
type Subcommand = Extract<Label, 'app-server' | 'generate-json-schema' | 'login' | 'logout'>
/** Ein Unterbefehl ist ein Wort ohne Flag (Art `argument`, wie bei agy); `--help` nennt ihn nicht. */
const words = (...names: [Subcommand, ...string[]]): CallValue => ({ value: names })
const subcommand = (name: Subcommand, role: Role, set = true): CallEntry => ({
  id: name,
  kind: 'argument',
  role,
  name,
  label: name,
  default: set ? words(name) : absent,
  help: false
})
export const configEntry = (
  label: Label,
  name: string,
  role: Role,
  value?: unknown,
  loosens?: CallEntry['loosens']
): CallEntry => ({
  id: 'config.' + name,
  kind: 'config',
  role,
  name,
  label,
  default: value === undefined ? absent : json(value),
  ...(loosens !== undefined && { loosens })
})
export const rpc = (id: Label, name: string, role: Role, value?: unknown): CallEntry => ({
  id,
  kind: 'rpc',
  role,
  name,
  label: id,
  default: value === undefined ? absent : json(value)
})
export const inherit = (value: CallValue): CallEntry => ({
  id: 'environment',
  kind: 'env',
  role: 'protocol',
  name: '*',
  label: 'environment',
  default: value
})
const profileVariables = [variable('codex-home', 'CODEX_HOME', true), variable('access-token', 'ACCESS_TOKEN', true)]

const provider = (label: Label, field: string, role: Role, value: unknown, loosens?: CallEntry['loosens']) =>
  configEntry(label, 'model_providers.' + MODEL_PROVIDER + '.' + field, role, value, loosens)

/** Der App Server über stdio; `--listen stdio://` ist Protokoll. */
export const appServer = [
  subcommand('app-server', 'protocol'),
  flag('listen', 'listen', '--listen', 'protocol', { value: 'stdio://' })
]

/**
 * Die `-c`-Schlüssel des Chats in fester Folge: das Modell kommt nur über das Abo (Anbieter mit `ACCESS_TOKEN`),
 * das Token bleibt aus den Befehlen der Shell. `features.shell_tool` folgt dem Nachweis der Freigaben.
 */
const chatConfig: CallEntry[] = [
  configEntry('model-provider', 'model_provider', 'protocol', MODEL_PROVIDER),
  configEntry('windows-sandbox', 'windows.sandbox', 'policy', 'unelevated', 'other-sandbox'),
  configEntry('unified-exec', 'features.unified_exec', 'policy', false, false),
  configEntry('shell-snapshot', 'features.shell_snapshot', 'policy', false, false),
  configEntry('shell-environment-exclude', 'shell_environment_policy.exclude', 'protocol', [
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
  provider('provider-request-max-retries', 'request_max_retries', 'policy', 0, false),
  provider('provider-stream-max-retries', 'stream_max_retries', 'policy', 0, false),
  configEntry('shell-tool', 'features.shell_tool', 'call')
]

/** Der Server `minimap` im Terminal (`codexTerminalServerConfig`), nur wenn die Agenten-API für den Ordner an ist. */
const terminalServer: CallEntry[] = [
  configEntry('mcp-command', 'mcp_servers.minimap.command', 'call'),
  configEntry('mcp-args', 'mcp_servers.minimap.args', 'call'),
  configEntry('mcp-cwd', 'mcp_servers.minimap.cwd', 'call'),
  configEntry('mcp-env-vars', 'mcp_servers.minimap.env_vars', 'call'),
  configEntry('agent-door', 'mcp_servers.minimap.env.MINIMAP_AGENT_DOOR', 'call'),
  configEntry('mcp-enabled', 'mcp_servers.minimap.enabled', 'call')
]

/** Vorgabe der Turn-Parameter ist das Leseprofil ohne Shell; den Wert je Turn gibt `codexTurnPolicy`. */
const readOnlyTurn = codexTurnPolicy({ profile: 'read-only', cwd: '' }, false)

const chatEntries: CallEntry[] = [
  ...appServer,
  ...chatConfig,
  // Thread und Turn folgen dem Profil (Q43); ohne Profil das Leseprofil.
  rpc('thread-sandbox', 'thread/start.sandbox', 'call', CODEX_THREAD_POLICY.sandbox),
  rpc('thread-approval-policy', 'thread/start.approvalPolicy', 'call', CODEX_THREAD_POLICY.approvalPolicy),
  // Der Server `minimap` des Threads mit Token und Tür (agenten-zugriff/27).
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

/** `codex login status` (`codex.account`): ob die CLI angemeldet ist (mehrere-konten/11). */
export const CODEX_LOGIN_STATUS: CallValues = { login: words('login', 'status') }

/** Der Befehl in der PTY (`codex.sign-in`); `codex login` öffnet die Anmeldung mit ChatGPT im Browser. */
export const codexLoginCall = (action: LoginAction): CallValues =>
  action === 'sign-in' ? { login: words('login') } : { logout: words('logout') }

export const CODEX_PATHS: readonly CallPath[] = [
  // Den Chat gibt es nur unter Windows x64.
  {
    id: 'codex.chat',
    provider: 'codex',
    mode: 'pipe',
    input: 'rpc-items',
    systems: ['win32-x64'],
    // Der App Server läuft je Konto, nicht je Umgebung; Ordner und Modell nennt erst der Thread (RPC).
    knows: 'app',
    calls: 'single',
    // Der Server kommt mit dem Thread (`thread-config`).
    reserved: ['mcp_servers.minimap'],
    entries: chatEntries,
    profiles: CODEX_CHAT_PROFILES
  },
  {
    id: 'codex.probe',
    provider: 'codex',
    mode: 'run',
    knows: 'app',
    calls: [
      { call: 'version', values: codexProbeValues('version') },
      { call: 'schema', values: codexProbeValues('schema', placeholder('out')) },
      { call: 'chat-help', values: codexProbeValues('chat-help') },
      { call: 'terminal-help', values: codexProbeValues('terminal-help') }
    ],
    unchecked: true,
    entries: probeEntries
  },
  {
    id: 'codex.terminal',
    provider: 'codex',
    mode: 'terminal',
    input: 'argument',
    knows: 'session',
    calls: 'single',
    helpCall: 'terminal-help',
    // Mit der Umgebung des Systemterminals, ohne die Einstellungen des App Servers; der Prompt nach `--`.
    entries: [
      ...terminalServer,
      inherit('present'),
      { ...flag('prompt', 'prompt', '--', 'protocol', absent, false), takes: 'input' }
    ]
  },
  // Das Konto bleibt bei der CLI: ganze Umgebung, kein eigenes Profil; die Anfragen gehen auf stdin.
  {
    id: 'codex.quota',
    provider: 'codex',
    mode: 'pipe',
    input: 'rpc-items',
    knows: 'app',
    calls: 'single',
    entries: [...appServer, inherit('present')]
  },
  {
    id: 'codex.account',
    provider: 'codex',
    mode: 'run',
    knows: 'app',
    calls: [{ call: 'status', values: CODEX_LOGIN_STATUS }],
    helpCall: 'terminal-help',
    entries: [subcommand('login', 'call', false), inherit('present')]
  },
  // An- und Abmelden in der PTY (mehrere-konten/11), nur auf Klick.
  {
    id: 'codex.sign-in',
    provider: 'codex',
    mode: 'terminal',
    knows: 'app',
    calls: [
      { call: 'login', values: codexLoginCall('sign-in') },
      { call: 'logout', values: codexLoginCall('sign-out') }
    ],
    helpCall: 'terminal-help',
    entries: [subcommand('login', 'call', false), subcommand('logout', 'call', false), inherit('present')]
  }
]

/** Der Wert je Start des App Servers: das Shell-Werkzeug nach dem Nachweis. */
export const codexServerValues = (shellTool: boolean): CallValues => ({
  'config.features.shell_tool': json(shellTool)
})

/** Die Werte des Servers `minimap` für einen Start im Terminal. */
export const codexTerminalValues = (server: SessionServerCommand, door: string, cwd: string): CallValues =>
  Object.fromEntries(
    Object.entries(codexTerminalServerConfig(server, door, cwd)).map(([name, value]) => ['config.' + name, json(value)])
  )

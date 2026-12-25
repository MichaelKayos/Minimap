/**
 * Die übrigen Aufrufwege von Claude Code im Katalog (cli-aufrufe/03, ADR 0045): der Agenten-Turn (`claude.turn`, ein
 * Weg für Autopilot, Inbox und Antwort nur lesend, Q6), `--bg` mit Fortsetzen (`claude.background`), die Antwort an
 * Hintergrund-Sessions (`claude.background-answer`), die Befehle für die PTY (`claude.terminal`), die Befehle der
 * Sessions (`claude.sessions`), das An- und Abmelden im Terminal (`claude.sign-in`), die Proben (`claude.probe`), das
 * Kontingent (`claude.quota`) und der Commit-Vorschlag (`claude.commit-suggestion`). Argument für Argument
 * aufgezeichnet (`fixtures/cli-aufrufe/`).
 */
import type { LoginAction, LoginMethod } from '../accounts/login'
import { managedInboxTools, type TurnInput } from '../agent-provider'
import { claudeSessionServerConfig, SESSION_SERVER_TOOLS } from '../agent-api/session-server'
import type { Refused } from '../file-problem'
import { terminalArgument } from '../prompts/encode/terminal'
import type { PromptReason } from '../prompts/reasons'
import type { StartInput } from '../sessions/provider-io'
import { REPORT_RESULT_TOOL } from '../studio/studio-tool'
import { call, CLAUDE_PRINT_ENVIRONMENT, configFolder, flag, policy, protocol, setting } from './claude'
import {
  CLAUDE_AUTOPILOT_MODES,
  CLAUDE_AUTOPILOT_PROFILES,
  CLAUDE_BACKGROUND_MODES,
  CLAUDE_BACKGROUND_PROFILES,
  CLAUDE_BACKGROUND_START_PROFILES,
  CLAUDE_MODES,
  CLAUDE_TURN_PROFILES,
  CLAUDE_UNATTENDED,
  workspacePermissions
} from './profiles'
import type { CallEntry, CallPath, CallValues, ChosenProfile, PathCall, PerCall } from './types'
import { placeholder, variable } from './values'

type Label = CallEntry['label']
const joined = (id: Label) => ({ ...call(id), joined: true }) as const

/** `claude -p` erbt nur die Allowlist (`printEnvironment` in `adapters/platform/claude-print-process.ts`). */
const allowlist: CallEntry = {
  id: 'environment',
  kind: 'env',
  role: 'protocol',
  name: '*',
  label: 'environment',
  default: { value: CLAUDE_PRINT_ENVIRONMENT }
}
/** `claude` über `runClaude` und in der PTY erbt die Umgebung der Plattform: die Login-Shell, unter Windows `claudeEnvironment()`. */
const platformEnvironment: CallEntry = {
  id: 'platform-environment',
  kind: 'env',
  role: 'protocol',
  name: '*',
  label: 'platform-environment',
  default: 'present'
}
/**
 * Der MCP-Endpunkt (`withAgentEnvironment`, für die PTY `withEnvironment`); die Werte legt die Plattform darüber. Dazu
 * auf jedem Weg der Konfigurationsordner des Kontos (mehrere-konten/04).
 */
const endpoint = [
  variable('mcp-token', 'MINIMAP_MCP_TOKEN', true),
  variable('mcp-port', 'MINIMAP_MCP_PORT'),
  configFolder
]
/** Die Variablen des Worktrees (`worktreeEnvironment`, worktree-management/07), je Aufruf. */
const worktree = [
  variable('worktree', 'MINIMAP_WORKTREE'),
  variable('worktree-branch', 'MINIMAP_WORKTREE_BRANCH'),
  variable('worktree-base', 'MINIMAP_WORKTREE_BASE'),
  variable('port-base', 'MINIMAP_PORT_BASE')
]
/** Proben und Kontingent setzen `disableAllHooks` nicht: Ohne `--setting-sources ''` liest die CLI dort auch Hooks. */
const isolated = flag('--setting-sources', policy('setting-sources', 'reads-hooks', { value: '' }))
/** Der Turn setzt `disableAllHooks`: Hier laufen auch dann keine Hooks. */
const isolatedTurn = flag('--setting-sources', policy('setting-sources', 'reads-config', { value: '' }))
/** `--safe-mode` wie im Chat, Vorgabe aus; der Schalter in den Einstellungen setzt ihn auch auf Proben und Kontingent (Q29). */
const safeMode = flag('--safe-mode', policy('safe-mode', false, 'absent'))

/**
 * Der Agenten-Turn: nie die MCP-Server des Nutzers (`--strict-mcp-config`); mit `--mcp-config` nur das
 * Studio-Werkzeug, die verwalteten Inbox-Werkzeuge und der Server `minimap` eines Gedankens, sonst gar kein MCP-Werkzeug. Kein `--safe-mode`.
 */
const turnEntries: CallEntry[] = [
  isolatedTurn,
  flag('-p', { ...protocol('print'), help: '--print' }),
  flag('--verbose', protocol('verbose')),
  flag('--output-format', protocol('output-format', { value: 'stream-json' })),
  flag('--include-partial-messages', protocol('include-partial-messages')),
  flag('--permission-mode', call('permission-mode')),
  flag('--permission-prompts', protocol('permission-prompts', { value: 'none' })),
  flag('--mcp-config', call('mcp-config')),
  flag('--strict-mcp-config', policy('strict-mcp-config', 'own-servers')),
  flag('--disallowedTools', call('disallowed-tools')),
  flag('--allowedTools', call('allowed-tools')),
  flag('--settings', { ...protocol('settings'), gathers: 'settings-key' }),
  flag('--json-schema', call('json-schema')),
  flag('--resume', call('resume')),
  flag('--session-id', call('session-id')),
  flag('--tools', call('tools')),
  flag('--model', call('model')),
  flag('--effort', call('effort')),
  setting('disable-all-hooks', 'disableAllHooks', 'policy', true, 'hooks-run'),
  // Wie im Chat: `--setting-sources ''` hält MEMORY.md nicht fern, nur dieser Schlüssel (agenten-zugriff/23).
  setting('auto-memory', 'autoMemoryEnabled', 'policy', false, 'reads-memory'),
  setting('permissions', 'permissions', 'call', undefined),
  allowlist,
  ...endpoint,
  // Nur der verifizierte Turn liefert diese einmalige Zuordnung, kein geerbter Client; geheim wie in `env-catalog.ts`
  // und im Weg `minimap.inbox` (cli-aufrufe/20).
  variable('inbox-turn', 'MINIMAP_INBOX_TURN', true),
  // Nur der Gedanke des mitgelieferten Agenten bekommt sie (`TurnInput.agentApi`), mit dem Server `minimap`.
  variable('agent-token', 'MINIMAP_AGENT_TOKEN', true),
  variable('agent-door', 'MINIMAP_AGENT_DOOR')
]

/**
 * `claude --bg`: Ohne Wahl fehlt der Schalter; `=` hält auch einen Namen mit „-“ am Anfang als Wert. Mit `mcp-config`
 * nur die Server der Werkzeugsätze („studio“, „extensions“; Spike 06 §2.3, erweiterungen/17, 32, 36), nur beim ersten
 * Start: beim Fortsetzen entstünde mit ihnen eine Kopie. Der Zugang der Arbeitsstände (Ticket 69) und, ohne
 * Werkzeugsatz, der Server `minimap` (agenten-zugriff/27) kommen ohne `--strict-mcp-config` nur dazu.
 */
const startEntries = (background: CallEntry, ...resume: CallEntry[]): CallEntry[] => [
  background,
  ...resume,
  flag('--model', joined('model')),
  flag('--effort', joined('effort')),
  flag('--permission-mode', joined('permission-mode')),
  flag('--name', joined('name')),
  flag('--mcp-config', call('mcp-config')),
  flag('--strict-mcp-config', call('strict-mcp-config')),
  flag('--allowedTools', call('allowed-tools')),
  flag('--mcp-config', joined('work-context-config')),
  flag('--mcp-config', joined('session-server-config'))
]

const present = 'present'
const text = (value: string) => ({ value })

/** `claude auth status --json`: über die Proben (`claude.probe`) und, ohne Pipes, über `claude.sessions`. */
export const CLAUDE_AUTH_STATUS: CallValues = { auth: { value: ['status'] }, json: present }

/** `claude auth --help` und `claude auth login --help` (`claude.sessions`): welche Befehle es gibt (mehrere-konten/07). */
export const CLAUDE_AUTH_HELP: CallValues = { auth: present, help: present }
export const CLAUDE_LOGIN_HELP: CallValues = { auth: { value: ['login'] }, help: present }

/** Der Befehl in der PTY (`claude.sign-in`). Ohne Zusatz meldet `claude auth login` mit dem Abo an. */
export const claudeLoginCall = (action: LoginAction, method: LoginMethod): CallValues => ({
  auth: { value: [action === 'sign-in' ? 'login' : 'logout'] },
  ...(action === 'sign-in' && method === 'console' && { console: present })
})
const signInCalls: readonly PathCall[] = [
  { call: 'login', values: claudeLoginCall('sign-in', 'subscription') },
  { call: 'login-console', values: claudeLoginCall('sign-in', 'console') },
  { call: 'logout', values: claudeLoginCall('sign-out', 'subscription') }
]

const probeCalls: readonly PathCall[] = [
  { call: 'version', values: { version: present } },
  { call: 'help', values: { help: present } },
  { call: 'auth', values: CLAUDE_AUTH_STATUS }
]

/** Ein Befehl an eine Session; welche, weiß erst der Aufruf. */
const sessionCall = (call: string): PathCall => ({ call, values: { [call]: { value: [placeholder(call)] } } })
const sessionCalls: readonly PathCall[] = [
  { call: 'version', values: { version: present } },
  { call: 'auth', values: CLAUDE_AUTH_STATUS },
  { call: 'auth-help', values: CLAUDE_AUTH_HELP },
  { call: 'login-help', values: CLAUDE_LOGIN_HELP },
  { call: 'agents', values: { agents: present, json: present } },
  { call: 'agents-all', values: { agents: present, json: present, all: present } },
  { call: 'attach-help', values: { attach: present, help: present } },
  sessionCall('attach'),
  sessionCall('stop'),
  sessionCall('remove')
]

const path = (
  id: string,
  mode: CallPath['mode'],
  input: CallPath['input'],
  shown: Pick<CallPath, 'knows' | 'calls'>,
  entries: readonly CallEntry[],
  mapping?: Pick<CallPath, 'profiles' | 'modes' | 'profilesFrom' | 'unattended'>
): CallPath => ({ id, provider: 'claude', mode, ...(input && { input }), ...shown, entries, ...mapping })

/** Ein Weg einer Session mit einem Aufruf in der Vorschau. */
const ofSession = { knows: 'session', calls: 'single' } as const

/** Der Prompt als Argument hinter `--`, nach den Zusatzargumenten; ein leerer entfällt. */
const promptArgument: CallEntry = {
  id: 'prompt',
  kind: 'flag',
  role: 'protocol',
  name: '--',
  label: 'prompt',
  default: 'absent',
  help: false,
  takes: 'input'
}

/**
 * Was ein unbeaufsichtigter Workflowschritt nicht darf (`UNATTENDED_DENIED`, workflows/74), nur für diesen Start; der
 * Start eines Tickets setzt es nicht. Ein Zusatz ohne jede Prüfung gäbe mehr Rechte, als freigegeben sind.
 */
const denied: CallEntry = {
  ...flag('--disallowedTools', call('disallowed-tools')),
  help: false,
  shared: true,
  bars: ['--dangerously-skip-permissions', '--allow-dangerously-skip-permissions']
}

export const CLAUDE_RUN_PATHS: readonly CallPath[] = [
  path('claude.turn', 'pipe', 'stdin-text', ofSession, turnEntries, {
    profiles: CLAUDE_TURN_PROFILES,
    modes: CLAUDE_MODES
  }),
  path(
    'claude.background',
    'run',
    'argument',
    ofSession,
    [
      ...startEntries(flag('--bg', protocol('background')), flag('--resume', call('resume'))),
      promptArgument,
      platformEnvironment,
      ...endpoint,
      ...worktree
    ],
    // Jeder Dialogstart folgt dem Terminalprofil (Q44), auch über Pipes.
    { profiles: CLAUDE_BACKGROUND_START_PROFILES, modes: CLAUDE_BACKGROUND_MODES, profilesFrom: 'claude.terminal' }
  ),
  // Der Start des Autopiloten (Q45): wie `--bg`, mit eigener Abbildung der Profile.
  path(
    'claude.autopilot',
    'run',
    'argument',
    ofSession,
    [
      ...startEntries(flag('--bg', protocol('background'))),
      denied,
      promptArgument,
      platformEnvironment,
      ...endpoint,
      ...worktree
    ],
    { profiles: CLAUDE_AUTOPILOT_PROFILES, modes: CLAUDE_AUTOPILOT_MODES, unattended: CLAUDE_UNATTENDED }
  ),
  // Über `claude -p` wie die Turns: `stop` und das Fortsetzen mit der Antwort nach `--`.
  path('claude.background-answer', 'run', 'argument', ofSession, [
    flag('--bg', call('background')),
    flag('--resume', call('resume')),
    flag('stop', call('stop')),
    promptArgument,
    allowlist,
    ...endpoint
  ]),
  // In der PTY: der Start mit `--bg`, der Hinweis zu `bypassPermissions` (den `--bg` verlangt, aber nie zeigt) und `attach`.
  path(
    'claude.terminal',
    'terminal',
    'argument',
    ofSession,
    [
      ...startEntries(flag('--bg', call('background'))),
      flag('--dangerously-skip-permissions', call('dangerously-skip-permissions')),
      flag('attach', call('attach')),
      promptArgument,
      platformEnvironment,
      ...endpoint,
      ...worktree
    ],
    { profiles: CLAUDE_BACKGROUND_PROFILES, modes: CLAUDE_BACKGROUND_MODES }
  ),
  path('claude.sessions', 'run', undefined, { knows: 'app', calls: sessionCalls }, [
    flag('auth', call('auth')),
    flag('agents', call('agents')),
    flag('--json', call('json')),
    flag('--all', call('all')),
    flag('attach', call('attach')),
    flag('--help', call('help')),
    flag('stop', call('stop')),
    flag('rm', call('remove')),
    flag('--version', call('version')),
    platformEnvironment,
    ...endpoint
  ]),
  // An- und Abmelden in der PTY (mehrere-konten/07), nur auf Klick: ohne Endpunkt und Token, die Anmeldung braucht keine.
  path('claude.sign-in', 'terminal', undefined, { knows: 'app', calls: signInCalls }, [
    flag('auth', call('auth')),
    flag('--console', call('console')),
    platformEnvironment,
    configFolder
  ]),
  // Proben und Anmeldung; mit `safe-mode` verlangt die Probe `--safe-mode` auch in `--help` (Pflichtliste des Chats).
  path('claude.probe', 'run', undefined, { knows: 'app', calls: probeCalls }, [
    safeMode,
    isolated,
    flag('auth', call('auth')),
    flag('--json', call('json')),
    flag('--version', call('version')),
    flag('--help', call('help')),
    allowlist,
    ...endpoint
  ]),
  // Steueranfrage des Agent SDK auf stdin; die Abfrage startet ausdrücklich keinen MCP-Server, auch ohne `--safe-mode`.
  path('claude.quota', 'run', 'stream-json', { knows: 'app', calls: 'single' }, [
    safeMode,
    isolated,
    flag('--strict-mcp-config', policy('strict-mcp-config', 'own-servers')),
    flag('--mcp-config', policy('mcp-config', 'own-servers', { value: JSON.stringify({ mcpServers: {} }) })),
    flag('-p', { ...protocol('print'), help: '--print' }),
    flag('--no-session-persistence', protocol('no-session-persistence')),
    flag('--verbose', protocol('verbose')),
    flag('--input-format', protocol('input-format', { value: 'stream-json' })),
    flag('--output-format', protocol('output-format', { value: 'stream-json' })),
    allowlist,
    configFolder
  ]),
  // Mit der eigenen Konfiguration des Nutzers; der Diff geht als Prompt auf stdin.
  path('claude.commit-suggestion', 'run', 'stdin-text', ofSession, [
    flag('-p', { ...protocol('print'), help: '--print' }),
    allowlist,
    configFolder
  ])
]

/**
 * Die Befehle, die einen Pull Request mergen, als Regeln von Claude Code (workflows/74): die GitHub-CLI in beiden Shells
 * und das Werkzeug der GitHub-Server über MCP. Kein vollständiger Schutz: `gh api`, ein Push auf die Basis oder ein
 * anders geschriebener Aufruf treffen keine Regel. `git merge` bleibt frei, weil ein Pull Request seine Basis holt.
 */
export const UNATTENDED_DENIED: readonly string[] = [
  'Bash(gh pr merge *)',
  'PowerShell(gh pr merge *)',
  'mcp__*__merge_pull_request'
]

/**
 * Die Werte je Aufruf des Agenten-Turns: das Profil (seine Abbildung steht in `CLAUDE_TURN_PROFILES`; `full` nimmt
 * die Regeln aus `settings.json` des Nutzers), die MCP-Konfiguration und die Zuordnung des Inbox-Turns.
 * `inbox`: das Programm der verwalteten Inbox-Werkzeuge mit seinem Aufruf aus dem Weg `minimap.inbox` (cli-aufrufe/06).
 */
export function claudeTurnCall(
  input: TurnInput,
  permissions: object,
  schema: string,
  inbox?: { command: string; args: readonly string[] },
  /** Die Ordner aus `core.hooksPath`; nur `workspace` könnte dort schreiben. */
  hooks: readonly string[] = []
) {
  const { capabilityProfile: profile, model, effort, session } = input
  const configs: string[] = []
  const allowed: string[] = []
  if (input.studioMcpConfig) {
    configs.push(input.studioMcpConfig)
    allowed.push(REPORT_RESULT_TOOL)
  }
  if (input.agentApi) {
    configs.push(claudeSessionServerConfig(input.agentApi.server))
    allowed.push(SESSION_SERVER_TOOLS)
  }
  if (inbox) {
    const server = {
      command: inbox.command,
      args: [...inbox.args],
      env: { MINIMAP_INBOX_TURN: '${MINIMAP_INBOX_TURN}' }
    }
    configs.push(JSON.stringify({ mcpServers: { inbox: server } }))
    allowed.push(...managedInboxTools.map((name) => 'mcp__inbox__' + name))
  }
  const values: CallValues = {
    ...(configs.length
      ? { 'mcp-config': { value: configs }, 'allowed-tools': text(allowed.join(',')) }
      : { 'disallowed-tools': text('mcp__*') }),
    ...(profile === 'workspace' && hooks.length && { permissions: workspacePermissions(hooks) }),
    'json-schema': text(schema),
    [session.kind === 'new' ? 'session-id' : 'resume']: text(session.id),
    ...(model && { model: text(model) }),
    ...(effort && { effort: text(effort) })
  }
  const handle = input.managedMcp?.handle
  const chosen: ChosenProfile = {
    id: profile,
    ...(profile === 'full' && { userRules: JSON.stringify(permissions) })
  }
  const env = { ...input.agentApi?.variables, ...(handle && { MINIMAP_INBOX_TURN: handle }) }
  return { values, profile: chosen, env: Object.keys(env).length ? env : undefined }
}

/** Ein Nullzeichen passt in keinen Befehl. */
const clean = (value = ''): string => value.replaceAll('\0', '')

/**
 * Die Werte je Aufruf eines Starts mit `--bg` (über Pipes und in der PTY) und sein Prompt als Argument, geformt vom
 * Kodierer `terminal` (cli-aufrufe/20): Nach „--“ ist auch ein Text mit „-“ am Anfang kein Schalter; ein einzelnes
 * Wort wie „update“ bekommt ein Leerzeichen und ist so kein Unterbefehl (`claude -- mcp` ruft `mcp` auf).
 * Steuerzeichen entfernt der Schutzsatz; Überlänge ist `too-large`, dann startet nichts. Den Modus setzt das Profil
 * über die Abbildung des Wegs mit ihren Abweichungen (cli-aufrufe/31, Q16).
 */
export function backgroundStartCall(
  start: StartInput
):
  | (Pick<PerCall, 'values' | 'template' | 'profile'> & { input: { kind: 'argument'; value: string } })
  | Refused<PromptReason> {
  const option = (id: string, value: string | undefined): CallValues => (value ? { [id]: text(value) } : {})
  const tools = start.toolConfigs ?? []
  const prompt = terminalArgument(start.prompt ?? '')
  if ('reason' in prompt) return prompt
  const values: CallValues = {
    ...option('model', start.model),
    ...option('effort', start.effort),
    ...option('name', clean(start.name).trim()),
    ...(tools.length > 0 && {
      'mcp-config': { value: tools.map(({ config }) => config) },
      'strict-mcp-config': present,
      'allowed-tools': { value: tools.flatMap(({ allowedTools }) => allowedTools) }
    }),
    ...(start.unattended?.denied && { 'disallowed-tools': { value: start.unattended.denied } }),
    ...option('work-context-config', start.workContextConfig),
    // Rein additiv, nicht neben einem Werkzeugsatz: Terminal-Sessions bleiben ohne Einschränkungen (Q96).
    ...(!tools.length && option('session-server-config', start.sessionServerConfig))
  }
  // Der Kontext des Starts füllt Zusatzargumente und Zusatzvariablen (cli-aufrufe/35).
  return {
    values,
    input: { kind: 'argument', value: prompt.value },
    ...(start.profile && { profile: { id: start.profile } }),
    ...(start.template && { template: start.template })
  }
}

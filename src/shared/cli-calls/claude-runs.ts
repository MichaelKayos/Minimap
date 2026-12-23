/**
 * Die übrigen Aufrufwege von Claude Code im Katalog (cli-aufrufe/03, ADR 0045): der Agenten-Turn (`claude.turn`, ein
 * Weg für Autopilot, Inbox und Antwort nur lesend, Q6), `--bg` mit Fortsetzen (`claude.background`), die Antwort an
 * Hintergrund-Sessions (`claude.background-answer`), die Befehle für die PTY (`claude.terminal`), die Befehle der
 * Sessions (`claude.sessions`), die Proben (`claude.probe`), das Kontingent (`claude.quota`) und der Commit-Vorschlag
 * (`claude.commit-suggestion`). Argument für Argument der heutige Aufruf (`fixtures/cli-aufrufe/`).
 */
import { managedInboxTools, type TurnInput } from '../agent-provider'
import type { Refused } from '../file-problem'
import { terminalArgument } from '../prompts/encode/terminal'
import type { PromptReason } from '../prompts/reasons'
import type { StartInput } from '../sessions/provider-io'
import { REPORT_RESULT_TOOL } from '../studio/studio-tool'
import { call, CLAUDE_PRINT_ENVIRONMENT, flag, policy, protocol, setting, variable } from './claude'
import {
  CLAUDE_AUTOPILOT_MODES,
  CLAUDE_AUTOPILOT_PROFILES,
  CLAUDE_BACKGROUND_MODES,
  CLAUDE_BACKGROUND_PROFILES,
  CLAUDE_BACKGROUND_START_PROFILES,
  CLAUDE_MODES,
  CLAUDE_TURN_PROFILES
} from './profiles'
import type { CallEntry, CallPath, CallValues, ChosenProfile, PerCall } from './types'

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
/** Der MCP-Endpunkt (`withAgentEnvironment`, für die PTY `withEnvironment`); die Werte legt die Plattform darüber. */
const endpoint = [variable('mcp-token', 'MINIMAP_MCP_TOKEN', true), variable('mcp-port', 'MINIMAP_MCP_PORT')]
/** Die Variablen des Worktrees (`worktreeEnvironment`, worktree-management/07), je Aufruf. */
const worktree = [
  variable('worktree', 'MINIMAP_WORKTREE'),
  variable('worktree-branch', 'MINIMAP_WORKTREE_BRANCH'),
  variable('worktree-base', 'MINIMAP_WORKTREE_BASE'),
  variable('port-base', 'MINIMAP_PORT_BASE')
]
const isolated = flag('--setting-sources', policy('setting-sources', { value: '' }))
/** `--safe-mode` wie im Chat, Vorgabe aus; der Schalter in den Einstellungen setzt ihn auch auf Proben und Kontingent (Q29). */
const safeMode = flag('--safe-mode', policy('safe-mode', 'absent'))

/**
 * Der Agenten-Turn: nie die MCP-Server des Nutzers (`--strict-mcp-config`); mit `--mcp-config` nur das
 * Studio-Werkzeug und die verwalteten Inbox-Werkzeuge, sonst gar kein MCP-Werkzeug. Kein `--safe-mode`.
 */
const turnEntries: CallEntry[] = [
  isolated,
  flag('-p', { ...protocol('print'), help: '--print' }),
  flag('--verbose', protocol('verbose')),
  flag('--output-format', protocol('output-format', { value: 'stream-json' })),
  flag('--include-partial-messages', protocol('include-partial-messages')),
  flag('--permission-mode', call('permission-mode')),
  flag('--permission-prompts', protocol('permission-prompts', { value: 'none' })),
  flag('--mcp-config', call('mcp-config')),
  flag('--strict-mcp-config', policy('strict-mcp-config')),
  flag('--disallowedTools', call('disallowed-tools')),
  flag('--allowedTools', call('allowed-tools')),
  flag('--settings', { ...protocol('settings'), gathers: 'settings-key' }),
  flag('--json-schema', call('json-schema')),
  flag('--resume', call('resume')),
  flag('--session-id', call('session-id')),
  flag('--tools', call('tools')),
  flag('--model', call('model')),
  flag('--effort', call('effort')),
  setting('disable-all-hooks', 'disableAllHooks', 'policy', true),
  setting('permissions', 'permissions', 'call', undefined),
  allowlist,
  ...endpoint,
  // Nur der verifizierte Turn liefert diese einmalige Zuordnung, kein geerbter Client; geheim wie in `env-catalog.ts`
  // und im Weg `minimap.inbox` (cli-aufrufe/20).
  variable('inbox-turn', 'MINIMAP_INBOX_TURN', true)
]

/**
 * `claude --bg`: Ohne Wahl fehlt der Schalter; `=` hält auch einen Namen mit „-“ am Anfang als Wert. Mit `mcp-config`
 * nur die Server der Werkzeugsätze („studio“, „extensions“; Spike 06 §2.3, erweiterungen/17, 32, 36), nur beim ersten
 * Start: beim Fortsetzen entstünde mit ihnen eine Kopie. Der Zugang der Arbeitsstände (Ticket 69) und, ohne
 * Werkzeugsatz, der Server `minimap-interactions` (Q96) kommen ohne `--strict-mcp-config` nur dazu.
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
  flag('--mcp-config', joined('interactions-config'))
]

const path = (
  id: string,
  mode: CallPath['mode'],
  input: CallPath['input'],
  entries: readonly CallEntry[],
  mapping?: Pick<CallPath, 'profiles' | 'modes' | 'profilesFrom'>
): CallPath => ({ id, provider: 'claude', mode, ...(input && { input }), entries, ...mapping })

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

export const CLAUDE_RUN_PATHS: readonly CallPath[] = [
  path('claude.turn', 'pipe', 'stdin-text', turnEntries, { profiles: CLAUDE_TURN_PROFILES, modes: CLAUDE_MODES }),
  path(
    'claude.background',
    'run',
    'argument',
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
    [
      ...startEntries(flag('--bg', protocol('background'))),
      promptArgument,
      platformEnvironment,
      ...endpoint,
      ...worktree
    ],
    { profiles: CLAUDE_AUTOPILOT_PROFILES, modes: CLAUDE_AUTOPILOT_MODES }
  ),
  // Über `claude -p` wie die Turns: `stop` und das Fortsetzen mit der Antwort nach `--`.
  path('claude.background-answer', 'run', 'argument', [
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
  path('claude.sessions', 'run', undefined, [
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
  // Proben und Anmeldung; mit `safe-mode` verlangt die Probe `--safe-mode` auch in `--help` (Pflichtliste des Chats).
  path('claude.probe', 'run', undefined, [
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
  path('claude.quota', 'run', 'stream-json', [
    safeMode,
    isolated,
    flag('--strict-mcp-config', policy('strict-mcp-config')),
    flag('--mcp-config', policy('mcp-config', { value: JSON.stringify({ mcpServers: {} }) })),
    flag('-p', { ...protocol('print'), help: '--print' }),
    flag('--no-session-persistence', protocol('no-session-persistence')),
    flag('--verbose', protocol('verbose')),
    flag('--input-format', protocol('input-format', { value: 'stream-json' })),
    flag('--output-format', protocol('output-format', { value: 'stream-json' })),
    allowlist
  ]),
  // Mit der eigenen Konfiguration des Nutzers; der Diff geht als Prompt auf stdin.
  path('claude.commit-suggestion', 'run', 'stdin-text', [
    flag('-p', { ...protocol('print'), help: '--print' }),
    allowlist
  ])
]

const present = 'present'
const text = (value: string) => ({ value })

/** `claude auth status --json`: über die Proben (`claude.probe`) und, ohne Pipes, über `claude.sessions`. */
export const CLAUDE_AUTH_STATUS: CallValues = { auth: { value: ['status'] }, json: present }

/**
 * Die Werte je Aufruf des Agenten-Turns: das Profil (seine Abbildung steht in `CLAUDE_TURN_PROFILES`; `full` nimmt
 * die Regeln aus `settings.json` des Nutzers), die MCP-Konfiguration und die Zuordnung des Inbox-Turns.
 * `inbox`: das Programm der verwalteten Inbox-Werkzeuge mit seinem Aufruf aus dem Weg `minimap.inbox` (cli-aufrufe/06).
 */
export function claudeTurnCall(
  input: TurnInput,
  permissions: object,
  schema: string,
  inbox?: { command: string; args: readonly string[] }
) {
  const { capabilityProfile: profile, model, effort, session } = input
  const configs: string[] = []
  const allowed: string[] = []
  if (input.studioMcpConfig) {
    configs.push(input.studioMcpConfig)
    allowed.push(REPORT_RESULT_TOOL)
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
  return { values, profile: chosen, env: handle ? { MINIMAP_INBOX_TURN: handle } : undefined }
}

/** Ein Nullzeichen passt in keinen Befehl. */
const clean = (value = ''): string => value.replaceAll('\0', '')

/**
 * Die Werte je Aufruf eines Starts mit `--bg` (über Pipes und in der PTY) und sein Prompt als Argument, geformt vom
 * Kodierer `terminal` (cli-aufrufe/20): Nach „--“ ist auch ein Text mit „-“ am Anfang kein Schalter; ein einzelnes
 * Wort wie „update“ bekommt ein Leerzeichen und ist so kein Unterbefehl (`claude -- mcp` ruft `mcp` auf).
 * Steuerzeichen entfernt der Schutzsatz; Überlänge ist `too-large`, dann startet nichts. Den Modus setzt das Profil
 * über die Abbildung des Wegs mit ihren Abweichungen (cli-aufrufe/31, Q16); `mode` setzt ihn darüber, nur für den
 * Start ohne Klick (`unattendedMode`: `acceptEdits`, wenn Claude `auto` ausblendet, nie `bypassPermissions`, Q45).
 */
export function backgroundStartCall(
  start: StartInput,
  mode?: string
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
    ...option('permission-mode', mode),
    ...option('name', clean(start.name).trim()),
    ...(tools.length > 0 && {
      'mcp-config': { value: tools.map(({ config }) => config) },
      'strict-mcp-config': present,
      'allowed-tools': { value: tools.flatMap(({ allowedTools }) => allowedTools) }
    }),
    ...option('work-context-config', start.workContextConfig),
    // Rein additiv, nicht neben einem Werkzeugsatz: Terminal-Sessions bleiben ohne Einschränkungen (Q96).
    ...(!tools.length && option('interactions-config', start.interactionsConfig))
  }
  // Der Kontext des Starts füllt Zusatzargumente und Zusatzvariablen (cli-aufrufe/35).
  return {
    values,
    input: { kind: 'argument', value: prompt.value },
    ...(start.profile && { profile: { id: start.profile } }),
    ...(start.template && { template: start.template })
  }
}

/**
 * Was eine angehaltene Hintergrund-Session als `respawnFlags` gespeichert haben darf, damit Minimap ihr antwortet:
 * Schalter ohne Wert und Optionen mit einem Wert (`savedBackgroundOptions`). Zusätzliche Flags verzweigten die
 * Unterhaltung; ein fremdes Flag sperrt die Antwort. Den Modus gibt der wirksame Aufruf vor (`respawnModes`, Q28).
 */
export const CLAUDE_RESPAWN_FLAGS = {
  switches: ['--strict-mcp-config', '--disable-slash-commands', '--no-chrome', '--restricted', '--safe-mode'],
  options: [
    '--setting-sources',
    '--settings',
    '--permission-mode',
    '--permission-prompts',
    '--model',
    '--effort',
    '--name',
    '--system-prompt',
    '--append-system-prompt',
    '--tools',
    '--disallowedTools',
    '--disallowed-tools'
  ]
} as const

/** Die Profile des Agenten-Turns, deren angehaltene Sessions eine Antwort bekommen: nur lesend und ohne Rückfragen. */
const RESPAWN_PROFILES: readonly ChosenProfile[] = [{ id: 'read-only' }, { id: 'full', userRules: '{}' }]

/**
 * Die Modi, mit denen eine angehaltene Hintergrund-Session gestartet sein darf, damit Minimap ihr antwortet
 * (cli-aufrufe/29, Q28): der wirksame `--permission-mode` von `claude.turn` in `read-only` und `full`, mit den
 * gespeicherten Abweichungen (`profile` wie `CliCalls.profile`). Ohne Abweichung `plan` und `dontAsk`.
 */
export function respawnModes(profile: (path: string, chosen: ChosenProfile) => CallValues | undefined): string[] {
  return RESPAWN_PROFILES.flatMap((chosen) => {
    const mode = profile('claude.turn', chosen)?.['permission-mode']
    return typeof mode === 'object' && typeof mode.value === 'string' ? [mode.value] : []
  })
}

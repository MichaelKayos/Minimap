/**
 * Die Aufrufwege von Claude Code im Katalog (cli-aufrufe/02, ADR 0045): der native Chat je Turn (`claude.chat`) und
 * die abgeschlossene Prüfung ohne Werkzeuge (`claude.sealed-review`), Argument für Argument der heutige Aufruf
 * (`fixtures/cli-aufrufe/`). Was ein Profil setzt, steht in der Abbildung `CLAUDE_CHAT_PROFILES` (cli-aufrufe/28); die
 * Prüfung ohne Werkzeuge hat kein Profil, ihre Werte sind fest.
 */
import { claudeSessionServerConfig, SESSION_SERVER_TOOLS, type SessionServerCommand } from '../agent-api/session-server'
import { INTERACTION_TOOL_NAMES } from '../interactions/mcp'
import type { NativeStart } from '../sessions/native-provider'
import { CLAUDE_CHAT_PROFILES, CLAUDE_MODES } from './profiles'
import type { CallEntry, CallPath, CallValues, ChosenProfile, PathOverrides } from './types'

/**
 * Was `claude -p` von der Umgebung erbt: nur Betriebssystem, eigene Anmeldung, Netz- und Zeichensatzkonfiguration,
 * dazu `LC_*` (`printEnvironment` in `adapters/platform/claude-print-process.ts`).
 */
export const CLAUDE_PRINT_ENVIRONMENT = [
  'PATH',
  'HOME',
  'USER',
  'LOGNAME',
  'USERPROFILE',
  'HOMEDRIVE',
  'HOMEPATH',
  'USERNAME',
  'SYSTEMROOT',
  'WINDIR',
  'COMSPEC',
  'PATHEXT',
  'TEMP',
  'TMP',
  'TMPDIR',
  'APPDATA',
  'LOCALAPPDATA',
  'PROGRAMDATA',
  'PROGRAMFILES',
  'PROGRAMFILES(X86)',
  'PROGRAMW6432',
  'XDG_CONFIG_HOME',
  'XDG_DATA_HOME',
  'XDG_CACHE_HOME',
  'XDG_RUNTIME_DIR',
  'DBUS_SESSION_BUS_ADDRESS',
  'CLAUDE_CONFIG_DIR',
  'CLAUDE_CODE_GIT_BASH_PATH',
  'SSL_CERT_FILE',
  'SSL_CERT_DIR',
  'NODE_EXTRA_CA_CERTS',
  'HTTPS_PROXY',
  'HTTP_PROXY',
  'NO_PROXY',
  'ALL_PROXY',
  'LANG'
] as const

type Label = CallEntry['label']
type Flag = Omit<CallEntry, 'kind' | 'name'>
export const flag = (name: string, entry: Flag): CallEntry => ({ kind: 'flag', name, ...entry })
const present = 'present'
const absent = 'absent'
export const policy = (id: Label, value: CallEntry['default'] = present) =>
  ({ id, label: id, role: 'policy', default: value }) as const
export const protocol = (id: Label, value: CallEntry['default'] = present) =>
  ({ id, label: id, role: 'protocol', default: value }) as const
/** Werte je Aufruf stehen in `--help` wie heute, auch wenn ein Aufruf sie nicht setzt. */
export const call = (id: Label) => ({ id, label: id, role: 'call', default: absent }) as const
export const setting = (id: Label, name: string, role: CallEntry['role'], value: unknown): CallEntry => ({
  id,
  kind: 'settings-key',
  role,
  name,
  label: id,
  default: value === undefined ? absent : { value: JSON.stringify(value) }
})
export const variable = (id: Label, name: string, secret?: true): CallEntry => ({
  id,
  kind: 'env',
  role: 'protocol',
  name,
  label: id,
  default: absent,
  ...(secret && { secret })
})

const json = (value: unknown) => ({ value: JSON.stringify(value) })
/** Die Prüfung ohne Werkzeuge: fest, ohne Profil; im Chat setzt das Profil den Wert. */
const fixedOr = (sealed: boolean, id: Label, value: CallEntry['default']) => (sealed ? protocol(id, value) : call(id))
const closed = ['Bash', 'Edit', 'Write']

/**
 * Die Einträge in der Folge der Befehlszeile. `--safe-mode` ist eine Option, Vorgabe aus (agenten-zugriff/11); mit
 * `--setting-sources ''` lädt Claude Code keine CLAUDE.md, Skills, Plugins oder Hooks des Nutzers. `--settings`
 * entsteht aus den Einträgen `settings-key`; die Regeln liegen unter `permissions`.
 */
function claudePrintEntries(sealed: boolean): CallEntry[] {
  return [
    flag('--safe-mode', policy('safe-mode', absent)),
    flag('--setting-sources', policy('setting-sources', { value: '' })),
    // 2.1.347 lehnt bypassPermissions mit --restricted ab. Die Einstellungen des Nutzers hält --setting-sources fern,
    // die Werkzeuge --tools und die Prüfung beim init.
    flag('--restricted', {
      ...policy('restricted'),
      dropWith: { entry: 'permission-mode', value: 'bypassPermissions' }
    }),
    flag('-p', { ...protocol('print'), help: '--print' }),
    flag('--verbose', protocol('verbose')),
    flag('--input-format', protocol('input-format', { value: 'stream-json' })),
    flag('--output-format', protocol('output-format', { value: 'stream-json' })),
    flag('--include-partial-messages', protocol('include-partial-messages')),
    flag('--tools', fixedOr(sealed, 'tools', { value: '' })),
    ...(sealed ? [flag('--no-session-persistence', protocol('no-session-persistence'))] : []),
    flag('--disallowedTools', fixedOr(sealed, 'disallowed-tools', { value: closed.join(',') })),
    flag('--disable-slash-commands', policy('disable-slash-commands')),
    flag('--permission-prompt-tool', protocol('permission-prompt-tool', { value: 'stdio' })),
    flag('--permission-mode', fixedOr(sealed, 'permission-mode', { value: 'default' })),
    // Belegt `--help` nur mit dem Profil `full` (`unattendedModes` in `adapters/claude-native/protocol.ts`).
    flag('--allow-dangerously-skip-permissions', {
      ...fixedOr(sealed, 'allow-dangerously-skip-permissions', absent),
      help: false
    }),
    // Fest (Q47): Die Prüfung beim `init` erwartet genau die Server des Aufrufs.
    flag('--strict-mcp-config', protocol('strict-mcp-config')),
    flag('--mcp-config', call('mcp-config')),
    // Genau die Werkzeuge von `minimap-interactions` (agent-driven-interactions/05, 10); den Server meldet die erste
    // Zeile auf stdin (`serversRequest`). Ohne den Schalter in `--help` bleibt die Fähigkeit aus, die CLI gilt weiter
    // (`interactions` in `adapters/claude-native/protocol.ts`), darum nicht in der Pflichtliste.
    flag('--allowedTools', { ...fixedOr(sealed, 'allowed-tools', absent), help: false }),
    flag('--no-chrome', policy('no-chrome')),
    flag('--settings', { ...protocol('settings'), gathers: 'settings-key' }),
    flag('--model', call('model')),
    flag('--effort', call('effort')),
    flag('--resume', call('resume')),
    flag('--session-id', call('session-id')),
    setting('disable-all-hooks', 'disableAllHooks', 'policy', true),
    setting('auto-memory', 'autoMemoryEnabled', 'policy', false),
    setting('settings-env', 'env', 'policy', {
      CLAUDE_BASH_MAINTAIN_PROJECT_WORKING_DIR: '1',
      CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: '1'
    }),
    setting('permissions-block-reads', 'permissions.blockReadsOutsideWorkingDirectories', 'protocol', true),
    setting('permissions-block-writes', 'permissions.blockWritesOutsideWorkingDirectories', 'protocol', true),
    setting('permissions-ask', 'permissions.ask', sealed ? 'protocol' : 'call', sealed ? [] : undefined),
    setting('permissions-allow', 'permissions.allow', sealed ? 'protocol' : 'call', undefined),
    // Die Werkzeuge des Servers `minimap` (agenten-zugriff/11) hinter denen des Profils, in derselben Liste.
    setting('session-server-allow', 'permissions.allow', sealed ? 'protocol' : 'call', undefined),
    setting('permissions-deny', 'permissions.deny', sealed ? 'protocol' : 'call', sealed ? closed : undefined),
    {
      id: 'environment',
      kind: 'env',
      role: 'protocol',
      name: '*',
      label: 'environment',
      default: { value: CLAUDE_PRINT_ENVIRONMENT }
    },
    // Der MCP-Endpunkt (`withAgentEnvironment`) und das Token je Session mit der Tür (`withPrintSessionTokens`).
    variable('mcp-token', 'MINIMAP_MCP_TOKEN', true),
    variable('mcp-port', 'MINIMAP_MCP_PORT'),
    variable('agent-token', 'MINIMAP_AGENT_TOKEN', true),
    variable('agent-door', 'MINIMAP_AGENT_DOOR')
  ]
}

export const CLAUDE_PATHS: readonly CallPath[] = [
  {
    id: 'claude.chat',
    provider: 'claude',
    mode: 'pipe',
    input: 'stream-json',
    entries: claudePrintEntries(false),
    profiles: CLAUDE_CHAT_PROFILES,
    modes: CLAUDE_MODES
  },
  {
    id: 'claude.sealed-review',
    provider: 'claude',
    mode: 'pipe',
    input: 'stream-json',
    entries: claudePrintEntries(true)
  }
]

/**
 * `--safe-mode` als Abweichung (cli-aufrufe/08): Er steht in `cli-calls.json` als `safe-mode` von Chat, Prüfung,
 * Proben und Kontingent (`CLAUDE_SAFE_MODE_PATHS`, Q29); damit verlangt die Probe ihn in `--help`, und ein Turn
 * bekommt den Server `minimap` nicht (agenten-zugriff/11).
 */
export const CLAUDE_SAFE_MODE: PathOverrides = { entries: { 'safe-mode': 'present' } }

/**
 * Die Werte je Aufruf von Chat und Prüfung (`sealed`). `server`: der Server `minimap` der Agenten-API für diesen Turn
 * (agenten-zugriff/11), nur er in `--mcp-config` und neben `--strict-mcp-config`; seine Werkzeuge ohne Rückfrage, denn
 * ob sie etwas dürfen, entscheidet das Tor. `interactions`: der Lauf bekommt `minimap-interactions` (über stdin) und
 * mit `--allowedTools` genau dessen Werkzeuge. Die werkzeuglose Prüfung bekommt beide nie.
 */
export function claudePrintValues(
  { sessionId, config }: NativeStart,
  resume: boolean,
  sealed: boolean,
  { server, interactions = false }: { server?: SessionServerCommand | undefined; interactions?: boolean } = {}
): CallValues {
  const minimap = sealed ? undefined : server
  return {
    ...(minimap && { 'session-server-allow': json([SESSION_SERVER_TOOLS]) }),
    'mcp-config': { value: minimap ? claudeSessionServerConfig(minimap) : JSON.stringify({ mcpServers: {} }) },
    ...(interactions && !sealed && { 'allowed-tools': { value: INTERACTION_TOOL_NAMES } }),
    ...(config.model !== 'default' && { model: { value: config.model } }),
    ...(config.effort ? { effort: { value: config.effort } } : {}),
    [resume ? 'resume' : 'session-id']: { value: sessionId }
  }
}

/** Das Profil des Chats mit seiner Unterwahl `shell`; die Prüfung ohne Werkzeuge hat keins. */
export const claudeChatProfile = ({ profile, shell }: NativeStart['config']): ChosenProfile => ({
  id: profile,
  ...(shell && { shell })
})

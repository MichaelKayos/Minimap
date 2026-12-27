/**
 * Die Aufrufwege von Claude Code im Katalog (cli-aufrufe/02, ADR 0045): der native Chat je Turn (`claude.chat`) und
 * die abgeschlossene Prüfung ohne Werkzeuge (`claude.sealed-review`), Argument für Argument aufgezeichnet
 * (`fixtures/cli-aufrufe/`). Was ein Profil setzt, steht in der Abbildung `CLAUDE_CHAT_PROFILES` (cli-aufrufe/28); die
 * Prüfung ohne Werkzeuge hat kein Profil, ihre Werte sind fest.
 */
import { claudeServersRequest, SESSION_SERVER_TOOLS, type SessionServerCommand } from '../agent-api/session-server'
import type { NativeStart } from '../sessions/native-provider'
import { CONFIG_FOLDER_VARIABLE } from './config-folder'
import { CLAUDE_CHAT_PROFILES, CLAUDE_MODES } from './profiles'
import type { CallEntry, CallPath, CallValues, ChosenProfile } from './types'
import { jsonValue as json, variable } from './values'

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
type Loosens = NonNullable<CallEntry['loosens']>
/** Ein einstellbarer Eintrag; `loosens` sagt, ob ein anderer Wert die Isolation lockert (cli-aufrufe/55). */
export const policy = (id: Label, loosens: Loosens, value: CallEntry['default'] = present) =>
  ({ id, label: id, role: 'policy', loosens, default: value }) as const
export const protocol = (id: Label, value: CallEntry['default'] = present) =>
  ({ id, label: id, role: 'protocol', default: value }) as const
/** Ein Wert je Aufruf; ohne ihn fehlt der Eintrag. Die Probe verlangt sein Flag in `--help` trotzdem. */
export const call = (id: Label) => ({ id, label: id, role: 'call', default: absent }) as const
export const setting = (
  id: Label,
  name: string,
  role: CallEntry['role'],
  value: unknown,
  loosens?: Loosens
): CallEntry => ({
  id,
  kind: 'settings-key',
  role,
  name,
  label: id,
  default: value === undefined ? absent : { value: JSON.stringify(value) },
  ...(loosens !== undefined && { loosens })
})

/**
 * Der Konfigurationsordner des Kontos (mehrere-konten/04, D1): auf jedem Weg von Claude Code. Nur ein weiteres Konto
 * bekommt ihn (`accountCalls`, als Protokollvariable vor `CliCalls.prepare`); das erste erbt die Umgebung wie bisher
 * (D12).
 */
export const configFolder = variable('config-dir', CONFIG_FOLDER_VARIABLE)

/** Die Prüfung ohne Werkzeuge: fest, ohne Profil; im Chat setzt das Profil den Wert. */
const fixedOr = (sealed: boolean, id: Label, value: CallEntry['default']) => (sealed ? protocol(id, value) : call(id))
const closed = ['Bash', 'Edit', 'Write']

const serversLine: CallEntry = {
  ...protocol('mcp-set-servers', absent),
  kind: 'stdin',
  name: 'mcp_set_servers',
  perCall: true
}

/**
 * Die Einträge in der Folge der Befehlszeile. `--safe-mode` ist eine Option, Vorgabe aus (agenten-zugriff/11); mit
 * `--setting-sources ''` lädt Claude Code keine CLAUDE.md, Skills, Plugins oder Hooks des Nutzers. Fehlt er, wirken
 * CLAUDE.md und Einstellungen (`reads-config`), Hooks aber nicht, solange `disableAllHooks` steht. `--settings`
 * entsteht aus den Einträgen `settings-key`; die Regeln liegen unter `permissions`.
 */
function claudePrintEntries(sealed: boolean): CallEntry[] {
  return [
    flag('--safe-mode', policy('safe-mode', false, absent)),
    flag('--setting-sources', policy('setting-sources', 'reads-config', { value: '' })),
    // 2.1.347 lehnt bypassPermissions mit --restricted ab. Die Einstellungen des Nutzers hält --setting-sources fern,
    // die Werkzeuge --tools und die Prüfung beim init.
    flag('--restricted', {
      ...policy('restricted', 'more-tools'),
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
    flag('--disable-slash-commands', policy('disable-slash-commands', false)),
    flag('--permission-prompt-tool', protocol('permission-prompt-tool', { value: 'stdio' })),
    flag('--permission-mode', fixedOr(sealed, 'permission-mode', { value: 'default' })),
    // Belegt `--help` nur mit dem Profil `full` (`unattendedModes` in `adapters/claude-native/protocol.ts`).
    flag('--allow-dangerously-skip-permissions', {
      ...fixedOr(sealed, 'allow-dangerously-skip-permissions', absent),
      help: false
    }),
    // Fest (Q47): Die Prüfung beim `init` erwartet genau die Server des Aufrufs.
    flag('--strict-mcp-config', protocol('strict-mcp-config')),
    flag('--mcp-config', protocol('mcp-config', { value: JSON.stringify({ mcpServers: {} }) })),
    // Der Server `minimap` (agenten-zugriff/27) als erste Zeile auf stdin: So überlebt er `--safe-mode`. Die Prüfung
    // ohne Werkzeuge bekommt ihn nie.
    ...(sealed ? [] : [serversLine]),
    flag('--no-chrome', policy('no-chrome', 'uses-chrome')),
    flag('--settings', { ...protocol('settings'), gathers: 'settings-key' }),
    flag('--model', call('model')),
    flag('--effort', call('effort')),
    flag('--resume', call('resume')),
    flag('--session-id', call('session-id')),
    setting('disable-all-hooks', 'disableAllHooks', 'policy', true, 'hooks-run'),
    // Allein dieser Schlüssel hält MEMORY.md fern, `--setting-sources ''` nicht (Messung agenten-zugriff/23, S2 und S9).
    setting('auto-memory', 'autoMemoryEnabled', 'policy', false, 'reads-memory'),
    setting(
      'settings-env',
      'env',
      'policy',
      { CLAUDE_BASH_MAINTAIN_PROJECT_WORKING_DIR: '1', CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: '1' },
      false
    ),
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
    variable('agent-door', 'MINIMAP_AGENT_DOOR'),
    configFolder
  ]
}

export const CLAUDE_PATHS: readonly CallPath[] = [
  {
    id: 'claude.chat',
    provider: 'claude',
    mode: 'pipe',
    input: 'stream-json',
    knows: 'session',
    calls: 'single',
    // Die Freigaben kommen aus `permissions.allow` in `--settings` und dem Profil.
    reserved: ['--allowedTools'],
    entries: claudePrintEntries(false),
    profiles: CLAUDE_CHAT_PROFILES,
    modes: CLAUDE_MODES
  },
  {
    id: 'claude.sealed-review',
    provider: 'claude',
    mode: 'pipe',
    input: 'stream-json',
    knows: 'session',
    calls: 'single',
    reserved: ['--allowedTools'],
    entries: claudePrintEntries(true)
  }
]

/**
 * Die Werte je Aufruf von Chat und Prüfung (`sealed`). `server`: der Server `minimap` der Agenten-API für diesen Turn
 * (agenten-zugriff/11, 27) als erste Zeile auf stdin; seine Werkzeuge ohne Rückfrage, denn ob sie etwas dürfen,
 * entscheidet das Tor. Die werkzeuglose Prüfung bekommt ihn nie.
 */
export function claudePrintValues(
  { sessionId, config }: NativeStart,
  resume: boolean,
  sealed: boolean,
  server?: SessionServerCommand
): CallValues {
  const minimap = sealed ? undefined : server
  return {
    ...(minimap && {
      'session-server-allow': json([SESSION_SERVER_TOOLS]),
      'mcp-set-servers': { value: claudeServersRequest(minimap) }
    }),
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

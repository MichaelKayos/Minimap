/**
 * Der Agenten-Turn von Codex im Katalog (`codex.turn`, agent-inbox/17, ADR 0045): der App Server über stdio wie im Chat
 * (`codex.ts`), aber mit der eigenen Anmeldung der CLI (`codex login`, `CODEX_HOME` des Nutzers) und auf jedem System.
 *
 * Weil dort auch die Konfiguration des Nutzers liegt, schalten feste `-c`-Schlüssel ab, was ein Turn ohne Aufsicht
 * nicht mitnehmen soll: Hooks, Apps, Plugins, Benachrichtigung. `projects` nennt den Arbeitsordner und seine
 * Elternordner nicht vertraut: So bleiben Regeln, Einstellungen und MCP-Server des Projekts aus, und Codex trägt den
 * Ordner nicht in `config.toml` ein (gemessen mit 0.175.0, siehe Ticket).
 */
import { managedInboxTools } from '../agent-provider'
import { appServer, configEntry, inherit, parsed, rpc } from './codex'
import { CODEX_TURN_PROFILES, profileValues } from './profiles'
import { FOLDER_SERVER_NAME } from '../mcp/folder-server'
import type { CallPath, CallValues, ProfileId } from './types'
import { variable } from './values'

/** Was der Turn erbt (Schreibung egal): System, Anmeldung der CLI und Netz; nie ein API-Schlüssel. */
const TURN_ENVIRONMENT = [
  'PATH',
  'HOME',
  'USER',
  'LOGNAME',
  'SHELL',
  'USERPROFILE',
  'HOMEDRIVE',
  'HOMEPATH',
  'USERNAME',
  'SystemRoot',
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
  'CODEX_HOME',
  'CODEX_CA_CERTIFICATE',
  'SSL_CERT_FILE',
  'SSL_CERT_DIR',
  'HTTPS_PROXY',
  'HTTP_PROXY',
  'NO_PROXY',
  'ALL_PROXY',
  'LANG',
  'LC_ALL'
] as const

/** Der Anbieter der Modelle, den der Thread zurückmelden muss: die Anmeldung mit ChatGPT, kein eigener Endpunkt. */
export const CODEX_TURN_PROVIDER = 'openai'

/** Sandbox und Freigaben eines Turns aus der Abbildung des Profils; Codex meldet sie am Thread zurück. */
export function codexInboxPolicy(profile: ProfileId, cwd: string) {
  const own = profileValues(CODEX_TURN_PROFILES, { id: profile }) ?? {}
  const sandbox = parsed(own['turn-sandbox-policy']) as { type: string; networkAccess: boolean }
  return {
    thread: {
      sandbox: parsed(own['thread-sandbox']) as string,
      approvalPolicy: parsed(own['thread-approval-policy']) as string
    },
    turn: {
      approvalPolicy: parsed(own['turn-approval-policy']) as string,
      sandboxPolicy: sandbox.type === 'workspaceWrite' ? { ...sandbox, writableRoots: [cwd] } : sandbox
    }
  }
}

/** Ob das Profil ohne Shell läuft und darum Minimaps Ordnerwerkzeuge braucht. */
export function codexNeedsFolderTools(profile: ProfileId): boolean {
  const shell = profileValues(CODEX_TURN_PROFILES, { id: profile })?.['config.features.shell_tool']
  return shell !== undefined && parsed(shell) === false
}

/** Ob Codex in diesem Profil mit Minimaps Ordnerwerkzeugen schreibt, statt mit `apply_patch` in seiner Sandbox. */
export const codexWritesWithTools = (profile: ProfileId): boolean =>
  profile === 'workspace' && codexNeedsFolderTools(profile)

/** Der Ordner und alle darüber; Codex sucht das Vertrauen je Ordner zuerst unter dessen eigenem Pfad. */
function foldersUpward(cwd: string): string[] {
  const folders: string[] = []
  const root = /^(?:[A-Za-z]:[\\/]|[\\/]{2}[^\\/]+[\\/][^\\/]+[\\/]?|\/)/.exec(cwd)?.[0] ?? ''
  let rest = cwd.replace(/[\\/]+$/, '')
  while (rest.length > root.length) {
    folders.push(rest)
    rest = rest.slice(0, Math.max(rest.lastIndexOf('/'), rest.lastIndexOf('\\')))
  }
  return [...folders, root || cwd]
}

const windowsKey = (folder: string) => folder.replaceAll('/', '\\').replace(/[A-Z]/g, (letter) => letter.toLowerCase())

/**
 * Die Werte je Aufruf: das fehlende Vertrauen als TOML-Tabelle, für den Arbeitsordner in jeder Schreibung (`folders`:
 * wie genannt und mit aufgelösten Verweisen). Unter Windows legt Codex Pfade mit `\` und A bis Z klein ab, Umlaute
 * unverändert; ein anders geschriebener Schlüssel wirkt nicht (gemessen mit 0.175.0 und `Übung`).
 */
export function codexTurnValues(folders: readonly string[], windows: boolean): CallValues {
  const written = folders.map((folder) => (windows ? windowsKey(folder) : folder))
  const known = [...new Set(written.flatMap(foldersUpward))]
  const rows = known.map((folder) => JSON.stringify(folder) + ' = { trust_level = "untrusted" }')
  return { 'config.projects': { value: '{ ' + rows.join(', ') + ' }' } }
}

const off = (label: Parameters<typeof configEntry>[0], name: string) =>
  configEntry(label, 'features.' + name, 'protocol', false)
/** Ein Schalter, den nur das Profil setzt; ohne ihn gilt die Vorgabe von Codex. */
const byProfile = (label: Parameters<typeof configEntry>[0], name: string) => configEntry(label, name, 'call')
const readOnly = codexInboxPolicy('read-only', '')

export const CODEX_TURN_PATH: CallPath = {
  id: 'codex.turn',
  provider: 'codex',
  mode: 'pipe',
  input: 'rpc-items',
  knows: 'session',
  calls: 'single',
  entries: [
    ...appServer,
    configEntry('model-provider', 'model_provider', 'protocol', CODEX_TURN_PROVIDER),
    configEntry('windows-sandbox', 'windows.sandbox', 'policy', 'unelevated', 'other-sandbox'),
    configEntry('web-search', 'web_search', 'policy', 'disabled', 'more-tools'),
    configEntry('notify', 'notify', 'protocol', []),
    // Den Beleg des Inbox-Turns bekommt nur der Server der Inbox, kein Befehl der Shell.
    configEntry('shell-environment-exclude', 'shell_environment_policy.exclude', 'protocol', ['MINIMAP_INBOX_TURN']),
    configEntry('unified-exec', 'features.unified_exec', 'policy', false, false),
    configEntry('shell-snapshot', 'features.shell_snapshot', 'policy', false, false),
    off('codex-hooks', 'hooks'),
    off('codex-apps', 'apps'),
    off('codex-plugins', 'plugins'),
    byProfile('shell-tool', 'features.shell_tool'),
    byProfile('codex-view-image', 'features.view_image'),
    byProfile('codex-image-generation', 'features.image_generation'),
    byProfile('codex-goals', 'features.goals'),
    byProfile('codex-agents', 'agents.enabled'),
    byProfile('codex-skills', 'skills.include_instructions'),
    byProfile('codex-bundled-skills', 'skills.bundled.enabled'),
    configEntry('project-trust', 'projects', 'call'),
    rpc('thread-sandbox', 'thread/start.sandbox', 'call', readOnly.thread.sandbox),
    rpc('thread-approval-policy', 'thread/start.approvalPolicy', 'call', readOnly.thread.approvalPolicy),
    // Schaltet die MCP-Server des Nutzers ab und nennt Minimaps eigene (`codexTurnServers`).
    rpc('thread-config', 'thread/start.config', 'call'),
    rpc('turn-approval-policy', 'turn/start.approvalPolicy', 'call', readOnly.turn.approvalPolicy),
    rpc('turn-sandbox-policy', 'turn/start.sandboxPolicy', 'call', readOnly.turn.sandboxPolicy),
    inherit({ value: TURN_ENVIRONMENT }),
    variable('inbox-turn', 'MINIMAP_INBOX_TURN', true)
  ],
  profiles: CODEX_TURN_PROFILES
}

/** Ein eigener MCP-Server von Minimap für diesen Turn. */
export interface CodexTurnServer {
  readonly command: string
  readonly args: readonly string[]
  readonly env?: Readonly<Record<string, string>>
}

/** `inbox`: die Werkzeuge der Inbox in V2, sein Beleg kommt aus der Umgebung; `folder`: die Ordnerwerkzeuge. */
export interface CodexTurnServers {
  readonly inbox?: CodexTurnServer | undefined
  readonly folder?: CodexTurnServer | undefined
}

/** Der Name, wenn der Nutzer ihn nicht schon vergeben hat: Codex legte beide Einträge sonst zusammen. */
function freeName(name: string, taken: readonly string[]): string {
  let free = name
  for (let count = 2; taken.includes(free); count++) free = `${name}_${count}`
  return free
}

/** So lange darf ein eigener Server starten: Unter Last braucht das Programm der App über 15 s (gemessen). */
export const CODEX_SERVER_START_SECONDS = 60

/** `required`: Startet der Server nicht, öffnet Codex den Thread nicht, statt ohne die Werkzeuge zu laufen. */
const ownServer = ({ command, args, env }: CodexTurnServer) => ({
  command,
  args: [...args],
  ...(env && { env: { ...env } }),
  enabled: true,
  required: true,
  startup_timeout_sec: CODEX_SERVER_START_SECONDS,
  default_tools_approval_mode: 'approve'
})

/**
 * `config` des Threads: jeder Server aus der Konfiguration des Nutzers aus, dazu nur Minimaps eigene. `folder` ist der
 * Name, unter dem Codex die Aufrufe der Ordnerwerkzeuge meldet.
 */
export function codexTurnServers(names: readonly string[], { inbox, folder }: CodexTurnServers = {}) {
  const servers: Record<string, unknown> = Object.fromEntries(names.map((name) => [name, { enabled: false }]))
  if (inbox)
    servers[freeName('minimap_inbox', names)] = {
      ...ownServer(inbox),
      env_vars: ['MINIMAP_INBOX_TURN'],
      enabled_tools: [...managedInboxTools]
    }
  const folderName = folder && freeName(FOLDER_SERVER_NAME, names)
  if (folder && folderName) servers[folderName] = ownServer(folder)
  return { config: { mcp_servers: servers }, folder: folderName }
}

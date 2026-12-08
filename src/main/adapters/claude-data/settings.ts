/**
 * Teil von ClaudeData: Einstellungen von Claude Code. Sucht, was für Model, Effort und
 * Berechtigungsmodus ohne Schalter gälte. Nur für die Anzeige „Standard (Wert)“.
 * Die Dateien werden nur gelesen. Aus ihnen und aus den Umgebungsvariablen
 * kommen nur die hier genannten Schlüssel weiter; nichts davon wird
 * protokolliert, denn daneben stehen oft Zugangsschlüssel.
 *
 * Quellen und Reihenfolge nach code.claude.com/docs/en (settings,
 * settings-reference, managed-settings, model-config, env-vars), Stand
 * 2026-11-29. Einzelheiten und Lücken stehen in Ticket 26.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'
import { efforts, modelAliases, models, permissionModes, type ClaudeDefaults, type Model } from '../../../shared/new-session'
import { isObject } from '../../../shared/claude-data/transcript-lines'

/** Je Alias die Variable, die sein Model ersetzt. */
const aliasVariable = (alias: Model) => `ANTHROPIC_DEFAULT_${alias.toUpperCase() as Uppercase<Model>}_MODEL` as const

/** Die Umgebungsvariablen, die hier zählen. Die Werte kommen von der Plattform. */
export const variableNames = [
  'ANTHROPIC_MODEL',
  'ANTHROPIC_DEFAULT_MODEL',
  'CLAUDE_CODE_EFFORT_LEVEL',
  'CLAUDE_CONFIG_DIR',
  ...models.map(aliasVariable)
] as const

type VariableName = (typeof variableNames)[number]
export type Variables = Partial<Record<VariableName, string>>

/** Was kein Objekt ist, gilt als leeres. */
const asObject = (value: unknown): Record<string, unknown> => (isObject(value) ? value : {})

interface SettingsFile {
  scope: 'managed' | 'local' | 'project' | 'user'
  content: Record<string, unknown>
}

/** Ein leerer Text gilt wie nicht gesetzt. */
const asText = (value: unknown): string | undefined =>
  typeof value === 'string' && value ? value : undefined

/** Was fehlt, sich nicht lesen lässt oder kein JSON ist, zählt nicht. */
function readSettings(file: string): Record<string, unknown> {
  try {
    return asObject(JSON.parse(readFileSync(file, 'utf8')))
  } catch {
    // Ohne Meldung: Sie könnte Zeilen aus der Datei enthalten.
    return {}
  }
}

/** `managed-settings.json`, danach die Ergänzungen. Spätere ersetzen frühere. */
function managedFileSettings(folder: string): Record<string, unknown> {
  const dropInFolder = join(folder, 'managed-settings.d')
  let dropIns: string[] = []
  try {
    dropIns = readdirSync(dropInFolder)
      .filter((name) => name.endsWith('.json') && !name.startsWith('.'))
      .sort()
  } catch {
    // Den Ordner gibt es meist nicht.
  }
  const files = [
    join(folder, 'managed-settings.json'),
    ...dropIns.map((name) => join(dropInFolder, name))
  ]
  return files.map(readSettings).reduce((merged, next) => {
    const result = { ...merged, ...next }
    // Diese Blöcke ergänzen sich Schlüssel für Schlüssel.
    for (const key of ['env', 'permissions', 'modelSettings']) {
      result[key] = { ...asObject(merged[key]), ...asObject(next[key]) }
    }
    return result
  }, {})
}

/**
 * Die Vorgaben der Firma: Es zählt nur die höchste Quelle, die etwas liefert,
 * erst die vom Server geholten, dann die Dateien. Ein Profil aus der
 * Geräteverwaltung liest die App nicht.
 */
function managedSettings(userFolder: string, systemFolder: string): Record<string, unknown> {
  const remote = readSettings(join(userFolder, 'remote-settings.json'))
  return Object.keys(remote).length ? remote : managedFileSettings(systemFolder)
}

/**
 * Die Wurzel des Git-Repositorys, in dem `folder` liegt. In einem Worktree die
 * des Haupt-Checkouts. `undefined` außerhalb eines Repositorys.
 */
function repositoryRoot(folder: string): string | undefined {
  for (let current = folder; ; current = dirname(current)) {
    const git = join(current, '.git')
    if (existsSync(git)) return rootAt(current, git)
    if (dirname(current) === current) return undefined
  }
}

/** Die Wurzel zu `.git` im Ordner `current`. */
function rootAt(current: string, git: string): string {
  try {
    if (statSync(git).isDirectory()) return current
    // Im Worktree ist „.git“ eine Datei, die ins Haupt-Repository zeigt.
    const target = /^gitdir:\s*(.+)$/m.exec(readFileSync(git, 'utf8'))?.[1]?.trim()
    const marker = `${sep}.git${sep}worktrees${sep}`
    const path = target ? resolve(current, target) : ''
    const at = path.indexOf(marker)
    return at < 0 ? current : path.slice(0, at)
  } catch {
    return current
  }
}

/**
 * Die lokale Datei liegt an der Wurzel des Repositorys, außer diese ist der
 * Benutzerordner. Eine ältere Datei im Startordner liest Claude weiter mit; die
 * an der Wurzel geht vor.
 */
function localSettingsFiles(startFolder: string, places: SettingsPlaces): string[] {
  const root = places.atRepositoryRoot ? repositoryRoot(startFolder) : undefined
  const folders =
    root && root !== places.home && root !== startFolder ? [root, startFolder] : [startFolder]
  return folders.map((folder) => join(folder, '.claude', 'settings.local.json'))
}

export interface SettingsPlaces {
  /** Ordner mit den Einstellungen des Benutzers, sonst `~/.claude`. */
  userFolder: string
  managedFolder: string
  home: string
  /** Ob die lokale Datei an der Wurzel des Repositorys liegen kann. */
  atRepositoryRoot: boolean
}

/** Alle Dateien, die höchste zuerst: Firma, lokal, Projekt, Benutzer. */
function settingsFiles(startFolder: string, places: SettingsPlaces): SettingsFile[] {
  const file = (scope: SettingsFile['scope'], path: string): SettingsFile => ({
    scope,
    content: readSettings(path)
  })
  return [
    { scope: 'managed', content: managedSettings(places.userFolder, places.managedFolder) },
    ...localSettingsFiles(startFolder, places).map((path) => file('local', path)),
    // Nur im Startordner, nicht in den Ordnern darüber.
    file('project', join(startFolder, '.claude', 'settings.json')),
    file('user', join(places.userFolder, 'settings.json'))
  ]
}

function first<T>(files: SettingsFile[], pick: (file: SettingsFile) => T | undefined): T | undefined {
  for (const file of files) {
    const value = pick(file)
    if (value !== undefined) return value
  }
  return undefined
}

/** Klein, ohne „[1m]“ und Datum. */
const plainName = (model: string): string =>
  model
    .toLowerCase()
    .replace(/\[1m\]$/, '')
    .replace(/-\d{8}$/, '')

/** Der Name, unter dem `modelSettings` ein Model führt. */
function canonicalModel(model: string, variable: (name: VariableName) => string | undefined): string {
  const plain = plainName(model)
  if (!Object.hasOwn(modelAliases, plain)) return plain
  const alias = plain as Model
  const own = variable(aliasVariable(alias))
  return own ? plainName(own) : modelAliases[alias].model
}

/**
 * In der Datei des Benutzers gilt `effortLevel` nur noch für Opus 5, Fable 5.1
 * und ältere. Für ein unbekanntes Model steht das nicht fest.
 */
function userEffortLevelApplies(model: string | undefined): boolean {
  const version = /^claude-(?:[a-z]+-)?(\d+)(?:-(\d{1,2}))?(?:-[a-z]+)?$/.exec(model ?? '')
  if (!version) return false
  return Number(version[1]) * 100 + Number(version[2] ?? 0) <= 501
}

/** `max` nehmen nur die Umgebungsvariable und der Schalter an. */
const fileEfforts: readonly string[] = efforts.filter((effort) => effort !== 'max')

function effortOf(
  files: SettingsFile[],
  model: string | undefined,
  variable: (name: VariableName) => string | undefined
): string | undefined {
  // Die Variable geht allen Dateien vor. „auto“ und „unset“ heißen: kein Wert.
  const fromVariable = variable('CLAUDE_CODE_EFFORT_LEVEL')?.toLowerCase()
  if (fromVariable) {
    return (efforts as readonly string[]).includes(fromVariable) ? fromVariable : undefined
  }
  const asEffort = (value: unknown): string | undefined =>
    typeof value === 'string' && fileEfforts.includes(value) ? value : undefined
  const canonical = model ? canonicalModel(model, variable) : undefined
  const perModel = (content: Record<string, unknown>): [string, unknown][] =>
    Object.entries(asObject(content['modelSettings'])).map(([name, entry]) => [
      canonicalModel(name, variable),
      asObject(entry)['effortLevel']
    ])
  // Ohne bekanntes Model lässt sich nicht sagen, ob ein Eintrag je Model gälte.
  // Dann entscheidet keine Datei ab der ersten, die solche Einträge hat.
  for (const { scope, content } of files) {
    const entries = perModel(content)
    if (!canonical && entries.some(([, level]) => asEffort(level))) return undefined
    const own = asEffort(entries.find(([name]) => name === canonical)?.[1])
    if (own) return own
    const general = asEffort(content['effortLevel'])
    if (general && (scope !== 'user' || userEffortLevelApplies(canonical))) return general
  }
  return undefined
}

function permissionModeOf(files: SettingsFile[]): string | undefined {
  const permissions = (file: SettingsFile): Record<string, unknown> =>
    asObject(file.content['permissions'])
  const mode = first(files, (file) => {
    const value = asText(permissions(file)['defaultMode'])
    // „default“ ist ein anderer Name für „manual“.
    const named = value === 'default' ? 'manual' : value
    if (!(permissionModes as readonly string[]).includes(named ?? '')) return undefined
    // Ein Projekt darf sich diese beiden nicht selbst geben.
    const fromProject = file.scope === 'local' || file.scope === 'project'
    return fromProject && (named === 'auto' || named === 'bypassPermissions') ? undefined : named
  })
  const disabled = (key: string): boolean =>
    files.some((file) => permissions(file)[key] === 'disable' || file.content[key] === 'disable')
  if (mode === 'auto' && disabled('disableAutoMode')) return undefined
  if (mode === 'bypassPermissions' && disabled('disableBypassPermissionsMode')) return undefined
  return mode
}

/**
 * `shell` sind die Variablen der Login-Shell. `chosenModel` ist die Wahl im
 * Dialog: Der Effort kann je Model verschieden sein.
 */
export function defaultsFrom(
  startFolder: string,
  places: SettingsPlaces,
  shell: Variables,
  chosenModel?: Model
): ClaudeDefaults {
  // Steht der Ordner nur in den Startdateien der Shell, kennt ihn die App nicht.
  const userFolder = shell.CLAUDE_CONFIG_DIR || places.userFolder
  const files = settingsFiles(startFolder, { ...places, userFolder })
  // Ein Eintrag unter „env“ ersetzt den Wert aus der Shell.
  const variable = (name: VariableName): string | undefined =>
    first(files, (file) => asText(asObject(file.content['env'])[name])) ?? asText(shell[name])
  const model =
    variable('ANTHROPIC_MODEL') ??
    first(files, (file) => asText(file.content['model'])) ??
    variable('ANTHROPIC_DEFAULT_MODEL')
  return {
    model,
    effort: effortOf(files, chosenModel ?? model, variable),
    permissionMode: permissionModeOf(files)
  }
}

/** Wo die Einstellungen liegen. Das sagt die Plattform. */
export interface SettingsSources {
  claudeDir(): string
  managedSettingsDir(): string
  readsLocalSettingsAtRepositoryRoot: boolean
}

export function settingsPlaces(sources: SettingsSources): SettingsPlaces {
  return {
    userFolder: sources.claudeDir(),
    managedFolder: sources.managedSettingsDir(),
    home: homedir(),
    atRepositoryRoot: sources.readsLocalSettingsAtRepositoryRoot
  }
}

/**
 * Ob der Hinweis zu `bypassPermissions` bestätigt ist. Claude Code schreibt dafür
 * `skipDangerousModePermissionPrompt: true` in die Einstellungen des Nutzers
 * (geprüft mit Claude Code 2.1.337); `--bg` verlangt das vor einem Start ohne
 * Rückfragen.
 */
export function bypassDisclaimerAccepted(userFolder: string): boolean {
  return readSettings(join(userFolder, 'settings.json'))['skipDangerousModePermissionPrompt'] === true
}

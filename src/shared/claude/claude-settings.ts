/**
 * Wertet die Einstellungen von Claude Code aus: was für Model, Effort und
 * Berechtigungsmodus ohne Schalter gälte. Nur für die Anzeige „Standard (Wert)“.
 * Rein: Die Dateien sammelt `adapters/claude-data/settings.ts`. Aus ihnen und
 * aus den Umgebungsvariablen kommen nur die hier genannten Schlüssel weiter;
 * nichts davon wird protokolliert, denn daneben stehen oft Zugangsschlüssel.
 *
 * Quellen und Reihenfolge nach code.claude.com/docs/en (settings,
 * settings-reference, managed-settings, model-config, env-vars), Stand
 * 2026-11-29. Einzelheiten und Lücken stehen in Ticket 26.
 */
import { asObject } from '../util/as-object'
import { efforts, modelAliases, models, permissionModes, type ClaudeDefaults, type Model } from '../new-session'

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

/** Eine Einstellungsdatei, schon gelesen. Was fehlte oder kein JSON war, ist leer. */
export interface SettingsFile {
  scope: 'managed' | 'local' | 'project' | 'user'
  content: Record<string, unknown>
}

/** Ein leerer Text gilt wie nicht gesetzt. */
const asText = (value: unknown): string | undefined => (typeof value === 'string' && value ? value : undefined)

function first<T>(files: readonly SettingsFile[], pick: (file: SettingsFile) => T | undefined): T | undefined {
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
  files: readonly SettingsFile[],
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

const permissionsOf = (file: SettingsFile): Record<string, unknown> => asObject(file.content['permissions'])

/** Schaltet eine der Dateien den Modus mit `key` ab (`disableAutoMode`, `disableBypassPermissionsMode`)? */
const modeDisabled = (files: readonly SettingsFile[], key: string): boolean =>
  files.some((file) => permissionsOf(file)[key] === 'disable' || file.content[key] === 'disable')

/**
 * Blendet die Claude-Konfiguration den Modus `auto` aus (`disableAutoMode`)?
 * Dann startet der Autopilot mit „Änderungen annehmen“ (always-on-agents/03, Q15).
 */
export const autoModeHidden = (files: readonly SettingsFile[]): boolean => modeDisabled(files, 'disableAutoMode')

function permissionModeOf(files: readonly SettingsFile[]): string | undefined {
  const mode = first(files, (file) => {
    const value = asText(permissionsOf(file)['defaultMode'])
    // „default“ ist ein anderer Name für „manual“.
    const named = value === 'default' ? 'manual' : value
    if (!(permissionModes as readonly string[]).includes(named ?? '')) return undefined
    // Ein Projekt darf sich diese beiden nicht selbst geben.
    const fromProject = file.scope === 'local' || file.scope === 'project'
    return fromProject && (named === 'auto' || named === 'bypassPermissions') ? undefined : named
  })
  if (mode === 'auto' && autoModeHidden(files)) return undefined
  if (mode === 'bypassPermissions' && modeDisabled(files, 'disableBypassPermissionsMode')) return undefined
  return mode
}

/**
 * `files`: alle Dateien, die höchste zuerst (Firma, lokal, Projekt, Benutzer).
 * `variables`: die der Login-Shell. `chosenModel`: die Wahl im Dialog, denn der
 * Effort kann je Model verschieden sein.
 */
export function claudeDefaults(
  files: readonly SettingsFile[],
  variables: Variables,
  chosenModel?: Model
): ClaudeDefaults {
  // Ein Eintrag unter „env“ ersetzt den Wert aus der Shell.
  const variable = (name: VariableName): string | undefined =>
    first(files, (file) => asText(asObject(file.content['env'])[name])) ?? asText(variables[name])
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

/** Die Ergänzungen in `managed-settings.d`: nur `.json`, keine versteckten, nach Namen. */
export const dropInNames = (names: readonly string[]): string[] =>
  names.filter((name) => name.endsWith('.json') && !name.startsWith('.')).sort()

/** Diese Blöcke der Firmen-Dateien ergänzen sich Schlüssel für Schlüssel. */
const mergedBlocks = ['env', 'permissions', 'modelSettings']

/** Die Firmen-Dateien (`managed-settings.json`, danach die Ergänzungen): Spätere ersetzen frühere. */
export function mergeManagedFiles(contents: readonly Record<string, unknown>[]): Record<string, unknown> {
  return contents.reduce<Record<string, unknown>>((merged, next) => {
    const result = { ...merged, ...next }
    for (const key of mergedBlocks) result[key] = { ...asObject(merged[key]), ...asObject(next[key]) }
    return result
  }, {})
}

/**
 * Die Vorgaben der Firma: Es zählt nur die höchste Quelle, die etwas liefert,
 * erst die vom Server geholten, dann die Dateien.
 */
export const pickManaged = (
  remote: Record<string, unknown>,
  fromFiles: () => Promise<Record<string, unknown>>
): Promise<Record<string, unknown>> => (Object.keys(remote).length ? Promise.resolve(remote) : fromFiles())

/**
 * Die Ordner mit der lokalen Datei: Sie liegt an der Wurzel des Repositorys,
 * außer diese ist der Benutzerordner oder der Startordner. Eine ältere Datei im
 * Startordner liest Claude weiter mit; die an der Wurzel geht vor.
 */
export function localSettingsFolders(startFolder: string, root: string | undefined, home: string): string[] {
  return root && root !== home && root !== startFolder ? [root, startFolder] : [startFolder]
}

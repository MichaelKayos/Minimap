/**
 * Teil von ClaudeData: Einstellungen von Claude Code. Sammelt die Dateien, die
 * für Model, Effort und Berechtigungsmodus zählen; ausgewertet werden sie rein
 * in `shared/claude-settings.ts`. Die Dateien werden nur gelesen. Nichts davon
 * wird protokolliert, denn daneben stehen oft Zugangsschlüssel.
 *
 * Quellen und Reihenfolge nach code.claude.com/docs/en (settings,
 * settings-reference, managed-settings, model-config, env-vars), Stand
 * 2026-11-29. Einzelheiten und Lücken stehen in Ticket 26.
 */
import { readFileSync } from 'node:fs'
import { readFile, readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import path, { join } from 'node:path'
import { asObject } from '../../../shared/as-object'
import { claudeDefaults, type SettingsFile, type Variables } from '../../../shared/claude-settings'
import type { ClaudeDefaults, Model } from '../../../shared/new-session'
import { nodeGitFiles } from '../node-files/git-files'
import { locateGit, type GitFiles } from '../../ports/git-files'

export { variableNames, type Variables } from '../../../shared/claude-settings'

/** Was kein JSON-Objekt ist, zählt nicht. */
function parseSettings(text: string): Record<string, unknown> {
  try {
    return asObject(JSON.parse(text))
  } catch {
    // Ohne Meldung: Sie könnte Zeilen aus der Datei enthalten.
    return {}
  }
}

/** Was fehlt, sich nicht lesen lässt oder kein JSON ist, zählt nicht. */
async function readSettings(file: string): Promise<Record<string, unknown>> {
  try {
    return parseSettings(await readFile(file, 'utf8'))
  } catch {
    return {}
  }
}

/** `managed-settings.json`, danach die Ergänzungen. Spätere ersetzen frühere. */
async function managedFileSettings(folder: string): Promise<Record<string, unknown>> {
  const dropInFolder = join(folder, 'managed-settings.d')
  let dropIns: string[] = []
  try {
    dropIns = (await readdir(dropInFolder))
      .filter((name) => name.endsWith('.json') && !name.startsWith('.'))
      .sort()
  } catch {
    // Den Ordner gibt es meist nicht.
  }
  const files = [
    join(folder, 'managed-settings.json'),
    ...dropIns.map((name) => join(dropInFolder, name))
  ]
  const contents = await Promise.all(files.map(readSettings))
  return contents.reduce((merged, next) => {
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
async function managedSettings(userFolder: string, systemFolder: string): Promise<Record<string, unknown>> {
  const remote = await readSettings(join(userFolder, 'remote-settings.json'))
  return Object.keys(remote).length ? remote : managedFileSettings(systemFolder)
}

/**
 * Die Wurzel des Git-Repositorys, in dem `folder` liegt. In einem Worktree die
 * des Haupt-Checkouts. `undefined` außerhalb eines Repositorys.
 */
async function repositoryRoot(
  folder: string,
  files: GitFiles = nodeGitFiles,
  paths: path.PlatformPath = path
): Promise<string | undefined> {
  const found = await locateGit(folder, files, paths)
  if (!found) return undefined
  // Im Worktree ist „.git“ eine Datei, die ins Haupt-Repository zeigt.
  const marker = `${paths.sep}.git${paths.sep}worktrees${paths.sep}`
  const gitDir = found.gitDir ?? ''
  const at = gitDir.indexOf(marker)
  return at < 0 ? found.folder : gitDir.slice(0, at)
}

/**
 * Die lokale Datei liegt an der Wurzel des Repositorys, außer diese ist der
 * Benutzerordner. Eine ältere Datei im Startordner liest Claude weiter mit; die
 * an der Wurzel geht vor.
 */
async function localSettingsFiles(startFolder: string, places: SettingsPlaces): Promise<string[]> {
  const root = places.atRepositoryRoot ? await repositoryRoot(startFolder) : undefined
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
async function collectSettingsFiles(startFolder: string, places: SettingsPlaces): Promise<SettingsFile[]> {
  const file = async (scope: SettingsFile['scope'], at: string): Promise<SettingsFile> => ({
    scope,
    content: await readSettings(at)
  })
  const [managed, locals, project, user] = await Promise.all([
    managedSettings(places.userFolder, places.managedFolder),
    localSettingsFiles(startFolder, places).then((paths) => Promise.all(paths.map((at) => file('local', at)))),
    // Nur im Startordner, nicht in den Ordnern darüber.
    file('project', join(startFolder, '.claude', 'settings.json')),
    file('user', join(places.userFolder, 'settings.json'))
  ])
  return [{ scope: 'managed', content: managed }, ...locals, project, user]
}

/**
 * `shell` sind die Variablen der Login-Shell. `chosenModel` ist die Wahl im
 * Dialog: Der Effort kann je Model verschieden sein.
 */
export async function defaultsFrom(
  startFolder: string,
  places: SettingsPlaces,
  shell: Variables,
  chosenModel?: Model
): Promise<ClaudeDefaults> {
  // Steht der Ordner nur in den Startdateien der Shell, kennt ihn die App nicht.
  const userFolder = shell.CLAUDE_CONFIG_DIR || places.userFolder
  const files = await collectSettingsFiles(startFolder, { ...places, userFolder })
  return claudeDefaults(files, shell, chosenModel)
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
  let text: string
  try {
    text = readFileSync(join(userFolder, 'settings.json'), 'utf8')
  } catch {
    return false
  }
  return parseSettings(text)['skipDangerousModePermissionPrompt'] === true
}

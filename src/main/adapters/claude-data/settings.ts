/**
 * Teil von ClaudeData: Einstellungen von Claude Code. Sammelt die Dateien, die
 * für Model, Effort und Berechtigungsmodus zählen; ausgewertet werden sie rein
 * in `shared/claude/claude-settings.ts`. Die Dateien werden nur gelesen. Nichts davon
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
import { asObject } from '../../../shared/util/as-object'
import {
  autoModeHidden,
  claudeDefaults,
  dropInNames,
  localSettingsFolders,
  mergeManagedFiles,
  pickManaged,
  type SettingsFile,
  type Variables
} from '../../../shared/claude/claude-settings'
import type { ClaudeDefaults, Model } from '../../../shared/new-session'
import { nodeGitFiles } from '../node-files/git-files'
import { locateGit, repositoryRootOf } from '../../../shared/git/git-location'
import type { GitFiles } from '../../ports/git-files'

export { variableNames, type Variables } from '../../../shared/claude/claude-settings'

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

/** `managed-settings.json`, danach die Ergänzungen (`mergeManagedFiles`). */
async function managedFileSettings(folder: string): Promise<Record<string, unknown>> {
  const dropInFolder = join(folder, 'managed-settings.d')
  let dropIns: string[] = []
  try {
    dropIns = dropInNames(await readdir(dropInFolder))
  } catch {
    // Den Ordner gibt es meist nicht.
  }
  const files = [join(folder, 'managed-settings.json'), ...dropIns.map((name) => join(dropInFolder, name))]
  return mergeManagedFiles(await Promise.all(files.map(readSettings)))
}

/** Die Vorgaben der Firma (`pickManaged`). Ein Profil aus der Geräteverwaltung liest die App nicht. */
async function managedSettings(userFolder: string, systemFolder: string): Promise<Record<string, unknown>> {
  return pickManaged(await readSettings(join(userFolder, 'remote-settings.json')), () =>
    managedFileSettings(systemFolder)
  )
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
  return found && repositoryRootOf(found, paths.sep)
}

/** Die lokalen Dateien (`localSettingsFolders`). */
async function localSettingsFiles(startFolder: string, places: SettingsPlaces): Promise<string[]> {
  const root = places.atRepositoryRoot ? await repositoryRoot(startFolder) : undefined
  return localSettingsFolders(startFolder, root, places.home).map((folder) =>
    join(folder, '.claude', 'settings.local.json')
  )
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

/** Blendet eine der Dateien für `startFolder` den Modus `auto` aus (always-on-agents/03)? */
export async function autoModeHiddenFor(
  startFolder: string,
  places: SettingsPlaces,
  shell: Variables
): Promise<boolean> {
  const userFolder = shell.CLAUDE_CONFIG_DIR || places.userFolder
  return autoModeHidden(await collectSettingsFiles(startFolder, { ...places, userFolder }))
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

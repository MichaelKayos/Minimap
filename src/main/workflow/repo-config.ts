/**
 * Die Workflow-Konfiguration im Repository (workflow-board/41): Gibt es im Ordner
 * `.minimap/workflow.json`, gilt sie für alle im Team; sonst die lokale aus
 * den Einstellungen der App. Gelesen wird sie wie die lokale über
 * `normalizeConfig`, also mit denselben Prüfungen und der Umstellung alter
 * Spaltenfarben. Geschrieben wird nur über einen Stand, den die Oberfläche
 * gelesen hat: Hat sich die Datei seitdem geändert, bleibt sie, wie sie ist.
 */
import { dirname, join } from 'node:path'
import type { Language } from '../../shared/i18n'
import { normalizeConfig, withUnknownKeys } from '../../shared/workflow/config'
import { REPO_CONFIG_PATH, REPO_CONFIG_VERSION, triageStatuses, type WorkflowConfig, type WorkflowConfigState } from '../../shared/workflow/model'
import { stripBom } from '../../shared/text-shape'
import type { AppData } from '../ports/app-data'
import { environmentFiles as files, sha256OfText } from '../adapters/node-files/text-files'
import { workflowConfig, workflowDefaults } from './config-store'
import { readText } from './read'
import { checkReference, serially } from './write'

type RepoRead =
  | { kind: 'none' }
  | { kind: 'ok'; config: WorkflowConfig; hash: string }
  | { kind: 'problem'; problem: 'invalid' | 'version' }

/** Liest `.minimap/workflow.json`. Ein Verweis nach draußen zählt als ungültig, nicht als fehlend. */
export async function readRepoConfig(environmentPath: string, language: Language): Promise<RepoRead> {
  const found = await files.resolveEntry(environmentPath, REPO_CONFIG_PATH)
  if (!found) return { kind: 'none' }
  const text = found.target ? await readText(found.target) : undefined
  if (text === undefined) return { kind: 'problem', problem: 'invalid' }
  let value: unknown
  try {
    // Ein Editor speichert mit BOM; JSON.parse verlangt den Text ohne.
    value = JSON.parse(stripBom(text))
  } catch {
    return { kind: 'problem', problem: 'invalid' }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { kind: 'problem', problem: 'invalid' }
  const version = (value as { version?: unknown }).version
  // Ohne `version` gilt die erste Fassung: So taugt auch eine von Hand geschriebene Datei.
  if (version !== undefined && version !== REPO_CONFIG_VERSION) return { kind: 'problem', problem: 'version' }
  return { kind: 'ok', config: normalizeConfig(value, workflowDefaults(language)), hash: sha256OfText(text) }
}

/** Die Konfiguration der Umgebung: aus dem Repository, wenn es die Datei gibt und sie taugt, sonst die lokale. */
export async function workflowConfigState(data: AppData, environmentPath: string, language: Language): Promise<WorkflowConfigState> {
  const repo = await readRepoConfig(environmentPath, language)
  if (repo.kind === 'ok') return { config: repo.config, source: 'repo', hash: repo.hash }
  const local = workflowConfig(data, environmentPath, language)
  return repo.kind === 'problem' ? { config: local, source: 'local', problem: repo.problem } : { config: local, source: 'local' }
}

/**
 * Der Text der Datei: JSON mit zwei Leerzeichen, Schlüssel immer in derselben
 * Folge, damit Änderungen im Diff klein bleiben, und mit Zeilenende am Schluss.
 * `withPrompts: false` lässt `prompt`, `featurePrompt` und `boardPrompt` weg:
 * Sobald es Datei-Vorlagen gibt, sind sie keine Quelle mehr (Ticket 04).
 * `epics` steht nur drin, wenn es Epics gibt. `previous`: der bisherige Text
 * der Datei; Schlüssel daraus, die die App nicht kennt, bleiben (`withUnknownKeys`).
 */
export function repoConfigText(config: WorkflowConfig, withPrompts = true, previous?: string): string {
  return configText(config, withPrompts, parsed(previous))
}

/** Wie `repoConfigText`, mit dem bisherigen Stand schon als Wert (Datei oder lokaler Eintrag). */
function configText(config: WorkflowConfig, withPrompts: boolean, previous: unknown): string {
  const ordered = {
    version: REPO_CONFIG_VERSION,
    root: config.root,
    columns: config.columns.map(({ id, title, color }) => ({ id, title, color })),
    mapping: Object.fromEntries(triageStatuses.map((status) => [status, config.mapping[status]])),
    fallback: config.fallback,
    sessionTarget: config.sessionTarget,
    ticketSession: config.ticketSession,
    featureSession: config.featureSession,
    ...(config.epics.length ? { epics: config.epics.map(({ id, title, description }) => ({ id, title, ...(description ? { description } : {}) })) } : {}),
    ...(withPrompts ? { prompt: config.prompt, featurePrompt: config.featurePrompt, boardPrompt: config.boardPrompt } : {})
  }
  return `${JSON.stringify(withUnknownKeys(ordered, previous), null, 2)}\n`
}

/** Der bisherige Inhalt der Datei, `undefined` ohne sie oder bei kaputtem JSON. */
function parsed(text: string | undefined): unknown {
  if (text === undefined) return undefined
  try {
    return JSON.parse(text) as unknown
  } catch {
    return undefined
  }
}

type RepoWriteResult =
  | { kind: 'saved'; hash: string }
  /** Die Datei hat sich seit `expected` geändert (oder entstand/verschwand). Sie bleibt, wie sie ist. */
  | { kind: 'changed' }
  /** Beim Anlegen: Es gibt sie schon. */
  | { kind: 'exists' }
  | { kind: 'refused' }
  | { kind: 'failed'; message: string }

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** Legt `.minimap/workflow.json` samt Ordner an; nie über eine vorhandene Datei. */
async function createRepoConfig(target: string, text: string): Promise<RepoWriteResult> {
  await files.makeFolder(dirname(target), { parents: true })
  if ((await files.createExclusive(target, text)) === 'exists') return { kind: 'exists' }
  return { kind: 'saved', hash: sha256OfText(text) }
}

/**
 * Schreibt die Konfiguration nach `.minimap/workflow.json`. `expected`: das
 * Kennzeichen des gelesenen Stands; `null` legt die Datei an und überschreibt
 * nie eine vorhandene („Im Repository speichern“). `withPrompts`: siehe `repoConfigText`.
 * `carried`: beim Anlegen der bisherige lokale Eintrag; Schlüssel daraus, die
 * die App nicht kennt, kommen mit ins Repository (workflow-board/48).
 */
export async function writeRepoConfig(
  environmentPath: string,
  config: WorkflowConfig,
  expected: string | null,
  withPrompts = true,
  carried?: unknown
): Promise<RepoWriteResult> {
  // Auch `.minimap` darf nicht über einen Verweis nach draußen führen.
  if ((await checkReference(environmentPath, REPO_CONFIG_PATH)) === undefined) return { kind: 'refused' }
  const target = join(environmentPath, ...REPO_CONFIG_PATH.split('/'))
  return serially(target, async (): Promise<RepoWriteResult> => {
    const found = await files.resolveEntry(environmentPath, REPO_CONFIG_PATH)
    if (found && !found.target) return { kind: 'refused' }
    const current = found?.target ? await readText(found.target) : undefined
    // Unbekannte Schlüssel kommen aus dem gelesenen Stand; ob es noch der erwartete ist, prüft `unchanged`.
    const text = configText(config, withPrompts, current !== undefined ? parsed(current) : expected === null ? carried : undefined)
    try {
      if (expected === null) return found ? { kind: 'exists' } : await createRepoConfig(target, text)
      const unchanged = (now: string | undefined): boolean => now !== undefined && sha256OfText(now) === expected
      if (!unchanged(current)) return { kind: 'changed' }
      if (current === text) return { kind: 'saved', hash: expected }
      const replaced = await files.writeText(found!.target!, text, { sha256: expected })
      return replaced === 'saved' ? { kind: 'saved', hash: sha256OfText(text) } : { kind: 'changed' }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') return { kind: expected === null ? 'exists' : 'changed' }
      return { kind: 'failed', message: message(error) }
    }
  })
}

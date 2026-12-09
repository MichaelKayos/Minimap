/**
 * Die Workflow-Konfiguration im Repository (workflow-board/41): Gibt es im Ordner
 * `.minimap/workflow.json`, gilt sie für alle im Team; sonst die lokale aus
 * den Einstellungen der App. Gelesen wird sie wie die lokale über
 * `normalizeConfig`, also mit denselben Prüfungen und der Umstellung alter
 * Spaltenfarben. Geschrieben wird nur über einen Stand, den die Oberfläche
 * gelesen hat: Hat sich die Datei seitdem geändert, bleibt sie, wie sie ist.
 */
import { join } from 'node:path'
import type { Language } from '../../shared/i18n'
import { normalizeConfig, withUnknownKeys } from '../../shared/workflow/config'
import { REPO_CONFIG_PATH, REPO_CONFIG_VERSION, triageStatuses, type WorkflowConfig, type WorkflowConfigState } from '../../shared/workflow/model'
import { stripBom } from '../../shared/text-shape'
import type { AppData } from '../ports/app-data'
import { environmentFilesPort } from '../environment-files'
import { workflowConfig, workflowDefaults } from './config-store'
import { serially, writeOutcome } from './write'

type RepoRead =
  | { kind: 'none' }
  | { kind: 'ok'; config: WorkflowConfig; hash: string }
  | { kind: 'problem'; problem: 'invalid' | 'version' }

/** Liest `.minimap/workflow.json`. Ein Verweis nach draußen zählt als ungültig, nicht als fehlend. */
export async function readRepoConfig(environmentPath: string, language: Language): Promise<RepoRead> {
  const read = await environmentFilesPort().readText(environmentPath, REPO_CONFIG_PATH)
  if ('reason' in read) {
    // Ein Verweis an ihrer Stelle zählt als Datei, auch einer nach draußen; ein Ordner des Pfads, der hinausführt, nicht.
    const there = typeof (await environmentFilesPort().kind(environmentPath, REPO_CONFIG_PATH, { follow: false })) === 'string'
    return there ? { kind: 'problem', problem: 'invalid' } : { kind: 'none' }
  }
  let value: unknown
  try {
    // Ein Editor speichert mit BOM; JSON.parse verlangt den Text ohne.
    value = JSON.parse(stripBom(read.text))
  } catch {
    return { kind: 'problem', problem: 'invalid' }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { kind: 'problem', problem: 'invalid' }
  const version = (value as { version?: unknown }).version
  // Ohne `version` gilt die erste Fassung: So taugt auch eine von Hand geschriebene Datei.
  if (version !== undefined && version !== REPO_CONFIG_VERSION) return { kind: 'problem', problem: 'version' }
  return { kind: 'ok', config: normalizeConfig(value, workflowDefaults(language)), hash: read.version }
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
    return JSON.parse(stripBom(text)) as unknown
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

/**
 * Schreibt die Konfiguration nach `.minimap/workflow.json`. `expected`: das
 * Kennzeichen des gelesenen Stands; `null` legt die Datei samt Ordner an und
 * überschreibt nie eine vorhandene („Im Repository speichern“). `withPrompts`:
 * siehe `repoConfigText`. `carried`: beim Anlegen der bisherige lokale Eintrag;
 * Schlüssel daraus, die die App nicht kennt, kommen mit ins Repository (workflow-board/48).
 */
export async function writeRepoConfig(
  environmentPath: string,
  config: WorkflowConfig,
  expected: string | null,
  withPrompts = true,
  carried?: unknown
): Promise<RepoWriteResult> {
  return serially(join(environmentPath, ...REPO_CONFIG_PATH.split('/')), async (): Promise<RepoWriteResult> => {
    if (expected === null) {
      // Auch `.minimap` darf nicht über einen Verweis nach draußen führen; das prüft der Port.
      const folder = await environmentFilesPort().makeFolder(environmentPath, REPO_CONFIG_PATH.split('/')[0]!, { parents: true })
      if (typeof folder === 'object') return writeOutcome(folder.reason, REPO_CONFIG_PATH)
    }
    const current = await environmentFilesPort().readText(environmentPath, REPO_CONFIG_PATH)
    if ('reason' in current && current.reason !== 'missing') return writeOutcome(current.reason, REPO_CONFIG_PATH)
    // Unbekannte Schlüssel kommen aus dem gelesenen Stand; ob es noch der erwartete ist, prüft die `version`.
    const text = configText(config, withPrompts, 'text' in current ? parsed(current.text) : expected === null ? carried : undefined)
    if (expected === null) {
      if ('text' in current) return { kind: 'exists' }
      const created = await environmentFilesPort().createExclusive(environmentPath, REPO_CONFIG_PATH, text)
      return 'version' in created ? { kind: 'saved', hash: created.version } : writeOutcome(created.reason, REPO_CONFIG_PATH)
    }
    if (!('text' in current) || current.version !== expected) return { kind: 'changed' }
    if (current.text === text) return { kind: 'saved', hash: expected }
    const written = await environmentFilesPort().writeText(environmentPath, REPO_CONFIG_PATH, text, { version: expected })
    return 'version' in written ? { kind: 'saved', hash: written.version } : writeOutcome(written.reason, REPO_CONFIG_PATH)
  })
}

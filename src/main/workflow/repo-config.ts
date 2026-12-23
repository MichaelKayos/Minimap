/**
 * Die Workflow-Konfiguration im Repository (workflow-board/41): Gibt es im Ordner
 * `.minimap/workflow.json`, gilt sie für alle im Team; sonst die lokale aus
 * den Einstellungen der App. Gelesen wird sie wie die lokale über
 * `normalizeConfig`, also mit denselben Prüfungen und der Umstellung alter
 * Spaltenfarben. Geschrieben wird nur über einen Stand, den die Oberfläche
 * gelesen hat: Hat sich die Datei seitdem geändert, bleibt sie, wie sie ist.
 */
import { type AbsolutePath, childEntry, ROOT_ENTRY } from '../../shared/brands'
import type { FileProblem } from '../../shared/file-problem'
import type { Language } from '../../shared/i18n'
import { configText, parsedJson, parseRepoConfig } from '../../shared/workflow/repo-config'
import { REPO_CONFIG_PATH, type WorkflowConfig, type WorkflowConfigState } from '../../shared/workflow/model'
import type { BoardConfig } from '../ports/board-config'
import { workflowConfig, workflowDefaults } from './config-store'
import { writeOutcome, type WriteOutcome } from './entries'
import type { EnvironmentFiles } from '../ports/environment-files'

type RepoRead =
  | { kind: 'none' }
  | { kind: 'ok'; config: WorkflowConfig; hash: string }
  | { kind: 'problem'; problem: 'invalid' | 'version' }

/** Liest `.minimap/workflow.json`. Ein Verweis nach draußen zählt als ungültig, nicht als fehlend. */
export async function readRepoConfig(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  language: Language
): Promise<RepoRead> {
  const read = await files.readText(environmentPath, REPO_CONFIG_PATH)
  if ('reason' in read) {
    // Ein Verweis an ihrer Stelle zählt als Datei, auch einer nach draußen; ein Ordner des Pfads, der hinausführt, nicht.
    const there = typeof (await files.kind(environmentPath, REPO_CONFIG_PATH, { follow: false })) === 'string'
    return there ? { kind: 'problem', problem: 'invalid' } : { kind: 'none' }
  }
  const parsed = parseRepoConfig(read.text, workflowDefaults(language))
  return parsed.kind === 'ok' ? { kind: 'ok', config: parsed.config, hash: read.version } : parsed
}

/** Die Konfiguration der Umgebung: aus dem Repository, wenn es die Datei gibt und sie taugt, sonst die lokale. */
export async function workflowConfigState(
  data: BoardConfig,
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  language: Language
): Promise<WorkflowConfigState> {
  const repo = await readRepoConfig(files, environmentPath, language)
  if (repo.kind === 'ok') return { config: repo.config, source: 'repo', hash: repo.hash }
  const local = workflowConfig(data, environmentPath, language)
  return repo.kind === 'problem'
    ? { config: local, source: 'local', problem: repo.problem }
    : { config: local, source: 'local' }
}

type RepoWriteResult =
  | { kind: 'saved'; hash: string }
  /** Die Datei hat sich seit `expected` geändert (oder entstand/verschwand). Sie bleibt, wie sie ist. */
  | { kind: 'changed' }
  /** Beim Anlegen: Es gibt sie schon. */
  | { kind: 'exists' }
  | { kind: 'refused' }
  | ({ kind: 'failed' } & FileProblem)

/**
 * Schreibt die Konfiguration nach `.minimap/workflow.json`. `expected`: das
 * Kennzeichen des gelesenen Stands; `null` legt die Datei samt Ordner an und
 * überschreibt nie eine vorhandene („Im Repository speichern“). `withPrompts`:
 * siehe `repoConfigText` in `shared/workflow/repo-config`. `carried`: beim Anlegen der bisherige lokale Eintrag;
 * Schlüssel daraus, die die App nicht kennt, kommen mit ins Repository (workflow-board/48).
 */
export async function writeRepoConfig(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  config: WorkflowConfig,
  expected: string | null,
  withPrompts = true,
  carried?: unknown
): Promise<RepoWriteResult> {
  if (expected === null) {
    // Auch `.minimap` darf nicht über einen Verweis nach draußen führen; das prüft der Port.
    const folder = await files.makeFolder(environmentPath, childEntry(ROOT_ENTRY, '.minimap'), { parents: true })
    if (typeof folder === 'object') return repoOutcome(writeOutcome(folder, REPO_CONFIG_PATH))
  }
  // Unbekannte Schlüssel kommen aus dem gelesenen Stand; ob es noch der erwartete ist, prüft `expect`.
  const result = await files.update(
    environmentPath,
    REPO_CONFIG_PATH,
    (current) =>
      configText(
        config,
        withPrompts,
        current !== undefined ? parsedJson(current) : expected === null ? carried : undefined
      ),
    { expect: expected === null ? 'absent' : { version: expected } }
  )
  return repoOutcome(writeOutcome(result, REPO_CONFIG_PATH))
}

const repoOutcome = (outcome: WriteOutcome): RepoWriteResult =>
  outcome.kind === 'saved' ? { kind: 'saved', hash: outcome.version } : outcome

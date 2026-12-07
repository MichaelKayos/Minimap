/**
 * Die Workflow-Konfiguration im Repository (workflow-board/41): Gibt es im Ordner
 * `.minimap/workflow.json`, gilt sie für alle im Team; sonst die lokale aus
 * den Einstellungen der App. Gelesen wird sie wie die lokale über
 * `normalizeConfig`, also mit denselben Prüfungen und der Umstellung alter
 * Spaltenfarben. Geschrieben wird nur über einen Stand, den die Oberfläche
 * gelesen hat: Hat sich die Datei seitdem geändert, bleibt sie, wie sie ist.
 */
import { randomBytes } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { Language } from '../../shared/i18n'
import { normalizeConfig } from '../../shared/workflow/config'
import { REPO_CONFIG_PATH, REPO_CONFIG_VERSION, triageStatuses, type WorkflowConfig, type WorkflowConfigState } from '../../shared/workflow/model'
import { sha256OfText, replaceFile } from '../explorer/canvas-file'
import { resolveEntry } from '../explorer/entries'
import { writes } from '../explorer/write-guard'
import { workflowConfig, workflowDefaults } from './config-store'
import { readText } from './read'
import { checkReference, serially } from './write'

type RepoRead =
  | { kind: 'none' }
  | { kind: 'ok'; config: WorkflowConfig; hash: string }
  | { kind: 'problem'; problem: 'invalid' | 'version' }

/** Liest `.minimap/workflow.json`. Ein Verweis nach draußen zählt als ungültig, nicht als fehlend. */
export async function readRepoConfig(environmentPath: string, language: Language): Promise<RepoRead> {
  const found = await resolveEntry(environmentPath, REPO_CONFIG_PATH)
  if (!found) return { kind: 'none' }
  const text = found.target ? await readText(found.target) : undefined
  if (text === undefined) return { kind: 'problem', problem: 'invalid' }
  let value: unknown
  try {
    value = JSON.parse(text)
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
export async function workflowConfigState(localFile: string, environmentPath: string, language: Language): Promise<WorkflowConfigState> {
  const repo = await readRepoConfig(environmentPath, language)
  if (repo.kind === 'ok') return { config: repo.config, source: 'repo', hash: repo.hash }
  const local = workflowConfig(localFile, environmentPath, language)
  return repo.kind === 'problem' ? { config: local, source: 'local', problem: repo.problem } : { config: local, source: 'local' }
}

/**
 * Der Text der Datei: JSON mit zwei Leerzeichen, Schlüssel immer in derselben
 * Folge, damit Änderungen im Diff klein bleiben, und mit Zeilenende am Schluss.
 * `withPrompts: false` lässt `prompt`, `featurePrompt` und `boardPrompt` weg:
 * Sobald es Datei-Vorlagen gibt, sind sie keine Quelle mehr (Ticket 04).
 */
export function repoConfigText(config: WorkflowConfig, withPrompts = true): string {
  const ordered = {
    version: REPO_CONFIG_VERSION,
    root: config.root,
    columns: config.columns.map(({ id, title, color }) => ({ id, title, color })),
    mapping: Object.fromEntries(triageStatuses.map((status) => [status, config.mapping[status]])),
    fallback: config.fallback,
    sessionTarget: config.sessionTarget,
    ticketSession: config.ticketSession,
    featureSession: config.featureSession,
    ...(withPrompts ? { prompt: config.prompt, featurePrompt: config.featurePrompt, boardPrompt: config.boardPrompt } : {})
  }
  return `${JSON.stringify(ordered, null, 2)}\n`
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

/**
 * Schreibt die Konfiguration nach `.minimap/workflow.json`. `expected`: das
 * Kennzeichen des gelesenen Stands; `null` legt die Datei an und überschreibt
 * nie eine vorhandene („Im Repository speichern“). `withPrompts`: siehe `repoConfigText`.
 */
export async function writeRepoConfig(
  environmentPath: string,
  config: WorkflowConfig,
  expected: string | null,
  withPrompts = true
): Promise<RepoWriteResult> {
  // Auch `.minimap` darf nicht über einen Verweis nach draußen führen.
  if ((await checkReference(environmentPath, REPO_CONFIG_PATH)) === undefined) return { kind: 'refused' }
  const target = join(environmentPath, ...REPO_CONFIG_PATH.split('/'))
  const text = repoConfigText(config, withPrompts)
  return serially(target, async (): Promise<RepoWriteResult> => {
    const found = await resolveEntry(environmentPath, REPO_CONFIG_PATH)
    if (found && !found.target) return { kind: 'refused' }
    const current = found?.target ? await readText(found.target) : undefined
    writes.begin()
    try {
      if (expected === null) {
        if (found) return { kind: 'exists' }
        await mkdir(dirname(target), { recursive: true })
        await writeFile(target, text, { encoding: 'utf8', flag: 'wx' })
        return { kind: 'saved', hash: sha256OfText(text) }
      }
      if (current === undefined || sha256OfText(current) !== expected) return { kind: 'changed' }
      if (current === text) return { kind: 'saved', hash: expected }
      const real = found!.target!
      const temp = join(dirname(real), `.${basename(real)}.minimap-${randomBytes(6).toString('hex')}.tmp`)
      try {
        await writeFile(temp, text, { encoding: 'utf8', flag: 'wx' })
        // Vergleichen und Ersetzen liegen nur durch dieses Lesen getrennt.
        const again = await readText(real)
        if (again === undefined || sha256OfText(again) !== expected) {
          await rm(temp, { force: true })
          return { kind: 'changed' }
        }
        await replaceFile(temp, real)
      } catch (error) {
        await rm(temp, { force: true }).catch(() => undefined)
        throw error
      }
      return { kind: 'saved', hash: sha256OfText(text) }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') return { kind: expected === null ? 'exists' : 'changed' }
      return { kind: 'failed', message: message(error) }
    } finally {
      writes.end()
    }
  })
}

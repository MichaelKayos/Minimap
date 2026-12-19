/**
 * Die Momentaufnahmen fürs Team im Ordner (kosten/09): „Für das Team speichern“ schreibt die eigene nach
 * `.minimap/usage/<Rechner>.json` (fehlt der Ordner, legt es ihn an); gelesen werden die der anderen Rechner,
 * ohne die eigene Datei. Eine Datei, die sich nicht lesen lässt oder dem Schema nicht genügt, fällt weg.
 * Das Format steht in `src/shared/costs/team-snapshot.ts` und `docs/agents/issue-tracker.md`.
 */
import { join } from 'node:path'
import { childEntry, type AbsolutePath } from '../../shared/brands'
import { TEAM_SAVE_REASONS } from '../../shared/contract/costs'
import type { CostData } from '../../shared/costs/cost-data'
import {
  machineFileName,
  readTeamSnapshot,
  TEAM_FOLDER,
  TEAM_SNAPSHOT_MAX_BYTES,
  teamSnapshotOf,
  type TeamSnapshot
} from '../../shared/costs/team-snapshot'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles, FileReason } from '../ports/environment-files'
import type { FileWatcher } from '../ports/file-watcher'
import type { Logger } from '../ports/logger'

type TeamSaveReason = (typeof TEAM_SAVE_REASONS)[number]

export type TeamWrite = { kind: 'saved'; file: string } | { kind: 'failed'; reason: TeamSaveReason }

export interface TeamFileParts {
  files: Pick<EnvironmentFiles, 'list' | 'readText' | 'update' | 'makeFolder'>
  /** Der Hostname (`HostPlatform.machineName`). */
  machineName(): string
  log: Pick<Logger, 'error'>
  now(): Date
}

/** Was die Oberfläche beim Namen nennt; jeder andere Grund ist `io`. */
const PASSED: Partial<Record<FileReason, TeamSaveReason>> = {
  denied: 'denied',
  'read-only': 'read-only',
  'no-space': 'no-space',
  locked: 'locked'
}

const saveReason = (reason: FileReason): TeamSaveReason => PASSED[reason] ?? 'io'

export function createTeamFiles({ files, machineName, log, now }: TeamFileParts) {
  /** Der eigene Dateiname; scheitert das System, gilt der Ersatzname. */
  function ownName(): string {
    try {
      return machineFileName(machineName())
    } catch (error) {
      log.error('Kosten: Rechnername lesen', error)
      return machineFileName('')
    }
  }

  async function readOne(environment: AbsolutePath, name: string): Promise<TeamSnapshot | undefined> {
    const entry = childEntry(TEAM_FOLDER, name)
    if (!entry) return undefined
    const read = await files.readText(environment, entry, { maxBytes: TEAM_SNAPSHOT_MAX_BYTES })
    return 'reason' in read ? undefined : readTeamSnapshot(read.text)
  }

  /** Die Momentaufnahmen der anderen Rechner, nach Dateiname; ohne Ordner keine. */
  async function others(environment: AbsolutePath): Promise<TeamSnapshot[]> {
    const listed = await files.list(environment, TEAM_FOLDER)
    if ('reason' in listed) return []
    const own = `${ownName()}.json`
    const names = listed
      .filter(({ name, kind }) => kind === 'file' && name.toLowerCase().endsWith('.json') && name.toLowerCase() !== own)
      .map(({ name }) => name)
      .sort()
    const read = await Promise.all(names.map((name) => readOne(environment, name)))
    return read.filter((one): one is TeamSnapshot => one !== undefined)
  }

  /** Schreibt die Momentaufnahme der eigenen Sessions von `data`; ersetzt die vorige dieses Rechners. */
  async function save(environment: AbsolutePath, data: CostData): Promise<TeamWrite> {
    const name = ownName()
    const entry = childEntry(TEAM_FOLDER, `${name}.json`)
    if (!entry) return { kind: 'failed', reason: 'io' }
    const text = `${JSON.stringify(teamSnapshotOf(data, name, now().toISOString()), null, 2)}\n`
    const write = () => files.update(environment, entry, () => text, { create: true })
    let result = await write()
    if ('reason' in result && result.reason === 'missing') {
      const made = await files.makeFolder(environment, TEAM_FOLDER, { parents: true })
      if (typeof made === 'object') return { kind: 'failed', reason: saveReason(made.reason) }
      result = await write()
    }
    return 'reason' in result ? { kind: 'failed', reason: saveReason(result.reason) } : { kind: 'saved', file: entry }
  }

  return { others, save }
}

export type TeamFiles = ReturnType<typeof createTeamFiles>

/** Beobachtet `.minimap/usage/` einer Umgebung; entsteht oder verschwindet der Ordner, meldet es das auch. */
export function watchTeamFolder(watcher: FileWatcher, log: Pick<Logger, 'error'>) {
  return (environment: AbsolutePath, onChange: () => void): Disposable => {
    const folder = join(environment, ...TEAM_FOLDER.split('/'))
    const watching = watcher.watch(folder, { depth: 0 }, (event) => {
      if (event.kind === 'error') log.error(`Beobachten von ${folder}`, event.message)
      if (event.kind !== 'ready') onChange()
    })
    return { dispose: () => watching.close() }
  }
}

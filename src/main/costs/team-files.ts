/**
 * Die Momentaufnahmen fürs Team im Ordner (kosten/09): „Für das Team speichern“ schreibt die eigene nach
 * `.minimap/usage/<Bezeichnung>.json` (fehlt der Ordner, legt es ihn an); gelesen werden die der anderen Rechner.
 * Die eigene erkennt `machineId` (`machine-label.ts`), nicht der Name: Zwei Rechner mit gleichem Hostname verdecken
 * einander nicht, und nach einer neuen Bezeichnung ersetzt das nächste Speichern die alte eigene Datei. Gehört der
 * Name schon der Datei eines anderen Rechners, hängt das Speichern den Anfang der Kennung an. Eine Datei von vor der
 * Bezeichnung (ohne `machineId`) gilt als eigene, wenn sie nach dem Hostname heißt. Eine Datei, die sich nicht lesen
 * lässt oder dem Schema nicht genügt, fällt weg. Das Format steht in `src/shared/costs/team-snapshot.ts` und
 * `docs/agents/issue-tracker.md`.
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
  type MachineLabel,
  type TeamSnapshot
} from '../../shared/costs/team-snapshot'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles, FileReason } from '../ports/environment-files'
import type { FileWatcher } from '../ports/file-watcher'
import type { Logger } from '../ports/logger'

type TeamSaveReason = (typeof TEAM_SAVE_REASONS)[number]

export type TeamWrite = { kind: 'saved'; file: string } | { kind: 'failed'; reason: TeamSaveReason }

export interface TeamFileParts {
  files: Pick<EnvironmentFiles, 'list' | 'readText' | 'update' | 'makeFolder' | 'remove'>
  /** Bezeichnung und Kennung dieses Rechners (`MachineLabels.current`). */
  machine(): MachineLabel
  /** Der Hostname (`HostPlatform.machineName`), nur für Dateien von vor der Bezeichnung. */
  hostname(): string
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

/** So viel der Kennung hängt an einem Namen, den schon ein anderer Rechner hat. */
const ID_SUFFIX = 8

/** Eine Datei im Ordner: ihr Name und, wenn sie gültig ist, ihr Inhalt. */
interface Listed {
  name: string
  snapshot?: TeamSnapshot
}

export function createTeamFiles({ files, machine, hostname, log, now }: TeamFileParts) {
  /** Der Name der Dateien von vor der Bezeichnung; scheitert das System, keiner. */
  function legacyName(): string | undefined {
    try {
      return `${machineFileName(hostname())}.json`
    } catch {
      return undefined
    }
  }

  async function readOne(environment: AbsolutePath, name: string): Promise<TeamSnapshot | undefined> {
    const entry = childEntry(TEAM_FOLDER, name)
    if (!entry) return undefined
    const read = await files.readText(environment, entry, { maxBytes: TEAM_SNAPSHOT_MAX_BYTES })
    return 'reason' in read ? undefined : readTeamSnapshot(read.text)
  }

  /** Die JSON-Dateien des Ordners nach Name; ohne Ordner keine. */
  async function listAll(environment: AbsolutePath): Promise<Listed[]> {
    const listed = await files.list(environment, TEAM_FOLDER)
    if ('reason' in listed) return []
    const names = listed
      .filter(({ name, kind }) => kind === 'file' && name.toLowerCase().endsWith('.json'))
      .map(({ name }) => name)
      .sort()
    return Promise.all(
      names.map(async (name) => {
        const snapshot = await readOne(environment, name)
        return snapshot ? { name, snapshot } : { name }
      })
    )
  }

  /** Gehört die Datei diesem Rechner? */
  function ownCheck(): (file: Listed) => boolean {
    const { machineId } = machine()
    const legacy = legacyName()
    return ({ name, snapshot }) =>
      snapshot !== undefined &&
      (snapshot.machineId === undefined ? name.toLowerCase() === legacy : snapshot.machineId === machineId)
  }

  /** Die Momentaufnahmen der anderen Rechner, nach Dateiname. */
  async function others(environment: AbsolutePath): Promise<TeamSnapshot[]> {
    const own = ownCheck()
    return (await listAll(environment)).flatMap((file) => (file.snapshot && !own(file) ? [file.snapshot] : []))
  }

  /** Der Name der eigenen Datei: die Bezeichnung als sicherer Name, bei einem fremden gleichen mit Teil der Kennung. */
  function nameFor(me: MachineLabel, all: readonly Listed[], own: (file: Listed) => boolean): string {
    const base = machineFileName(me.label)
    const taken = all.find((file) => file.name.toLowerCase() === `${base}.json`)
    if (!taken || own(taken)) return `${base}.json`
    return `${base.slice(0, 54)}-${machineFileName(me.machineId).slice(0, ID_SUFFIX)}.json`
  }

  /** Räumt frühere eigene Dateien mit anderem Namen weg; scheitert das, bleiben sie und gelten weiter als eigene. */
  async function removeOld(
    environment: AbsolutePath,
    all: readonly Listed[],
    own: (file: Listed) => boolean,
    kept: string
  ) {
    for (const file of all) {
      const entry = own(file) && file.name !== kept ? childEntry(TEAM_FOLDER, file.name) : undefined
      const removed = entry ? await files.remove(environment, entry) : 'removed'
      if (removed !== 'removed') log.error('Kosten: alte Momentaufnahme entfernen', removed.reason)
    }
  }

  /** Schreibt die Momentaufnahme der eigenen Sessions von `data`; ersetzt die vorige dieses Rechners. */
  async function save(environment: AbsolutePath, data: CostData): Promise<TeamWrite> {
    const me = machine()
    const all = await listAll(environment)
    const own = ownCheck()
    const name = nameFor(me, all, own)
    const entry = childEntry(TEAM_FOLDER, name)
    if (!entry) return { kind: 'failed', reason: 'io' }
    const text = `${JSON.stringify(teamSnapshotOf(data, me, now().toISOString()), null, 2)}\n`
    const write = () => files.update(environment, entry, () => text, { create: true })
    let result = await write()
    if ('reason' in result && result.reason === 'missing') {
      const made = await files.makeFolder(environment, TEAM_FOLDER, { parents: true })
      if (typeof made === 'object') return { kind: 'failed', reason: saveReason(made.reason) }
      result = await write()
    }
    if ('reason' in result) return { kind: 'failed', reason: saveReason(result.reason) }
    await removeOld(environment, all, own, name)
    return { kind: 'saved', file: entry }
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

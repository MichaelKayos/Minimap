/**
 * Reste im Sandbox-Ordner (ADR 0048): ein abgebrochenes Löschen zu Ende bringen oder zurücknehmen, ein abgebrochenes
 * Anlegen wegräumen.
 */
import { dirname } from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import {
  deletedFolderName,
  deletedIdOf,
  sandboxFolderName,
  stagingIdOf,
  worktreesFolderName
} from '../../shared/sandbox/folder-name'
import { parseSandboxMarker, SANDBOX_MARKER_PATH, type SandboxMarker } from '../../shared/sandbox/marker'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { SandboxFolders } from '../ports/sandbox-folders'
import { isUnchanged, type SandboxChangesOf } from './changes'
import { folderIn, fullPath } from './folder-in'
import type { SandboxGuard } from './guard'
import type { ListedSandbox } from './listing'
import { moveBack } from './move-pair'
import type { SandboxPlace } from './place'
import { settle } from './settled'
import type { SandboxWorkers } from './workers'

export interface RemainderOptions {
  signal: AbortSignal
  /** Ob der Rest des Anlegens mit dieser Kennung weg darf. Ohne Angabe bleiben alle. */
  staging?: (id: string) => boolean | Promise<boolean>
}

/** Die Namen im Sandbox-Ordner: was jetzt weg ist und was noch liegt. */
export interface RemainderReport {
  finished: string[]
  remaining: string[]
  /** Was wieder an seinem Platz liegt: Das Löschen stand nicht fest, und sie ist nicht sicher unverändert. */
  restored: ListedSandbox[]
}

/** `settled`: Das Löschen steht fest, oder es ist nur noch die leere Hülle oder die alte Kopie einer behaltenen da. */
type Remainder = { settled: true; movedTo?: AbsolutePath } | { settled: false; marker: SandboxMarker }

/** Ein Rest und wo er vorher lag. */
interface Former extends ListedSandbox {
  id: string
  root: AbsolutePath
  worktrees: AbsolutePath
}

/**
 * Minimaps eigene Daten zu diesen Ordnern. Berechnet jetzt, solange es die Ordner gibt, was zu ihnen gehört; entfernt es
 * erst mit dem Aufruf des Ergebnisses: `true`, wenn alles weg ist. Beides wirft nicht. Mit `to` sind die Ordner dorthin
 * umgezogen: Was der Nutzer schrieb, zieht mit, nur der Rest geht.
 */
export type PlanData = (folders: readonly AbsolutePath[]) => Promise<(to?: readonly AbsolutePath[]) => Promise<boolean>>

interface RemainderParts {
  files: Pick<EnvironmentFiles, 'readText' | 'update'>
  folders: SandboxFolders
  place: SandboxPlace
  /** Woran gerade gelöscht oder verschoben wird, das ist kein Rest. */
  guard: Pick<SandboxGuard, 'alone'>
  workers: Pick<SandboxWorkers, 'look'>
  changesOf: SandboxChangesOf
  planData: PlanData
  report(what: string): void
  now(): number
}

/** Löscht erst die Worktrees, dann die Sandbox, zuletzt ihre Markierung: An ihr erkennt das Aufräumen den Rest. */
export async function discardBoth(
  { folders, report }: Pick<RemainderParts, 'folders' | 'report'>,
  sandbox: AbsolutePath,
  worktrees: AbsolutePath | undefined,
  signal: AbortSignal
): Promise<boolean> {
  for (const folder of worktrees ? [worktrees, sandbox] : [sandbox]) {
    const outcome = await folders.discard(folder, { signal, keepLast: SANDBOX_MARKER_PATH })
    if (outcome === 'removed') continue
    report(`${folder}: ${outcome === 'stopped' ? 'Frist' : outcome.reason}`)
    return false
  }
  return true
}

export function createRemainders(parts: RemainderParts) {
  const { files, folders, place, guard, workers, changesOf, planData, report, now } = parts

  /** Ob unter dem Namen zum Löschen wirklich eine Sandbox dieses Profils liegt oder nur noch ihre leere Hülle. */
  async function remainderAt(folder: AbsolutePath, id: string): Promise<Remainder | undefined> {
    if ((await folders.kind(folder)) !== 'folder') return undefined
    const read = await files.readText(folder, SANDBOX_MARKER_PATH)
    if (!('reason' in read)) {
      const marker = parseSandboxMarker(read.text)
      if (marker?.id !== id || marker.profile !== place.profile) return undefined
      const movedTo = fullPath(marker.movedTo)
      if (movedTo) return { settled: true, movedTo }
      return marker.deletionSettledAt === undefined ? { settled: false, marker } : { settled: true }
    }
    return (await isEmptyShell(folder)) && !(await hasOwnWorktrees(folder, id)) ? { settled: true } : undefined
  }

  async function isEmptyShell(folder: AbsolutePath): Promise<boolean> {
    const isEmpty = async (path: AbsolutePath, except?: string) => {
      const names = await folders.names(path)
      return !('reason' in names) && names.every((name) => name === except)
    }
    const markerFolder = dirname(SANDBOX_MARKER_PATH)
    return (await isEmpty(folder, markerFolder)) && (await isEmpty(folderIn(folder, markerFolder)))
  }

  /**
   * Ob neben der leeren Hülle noch Worktrees liegen, die zu ihr gehören können. Ein Löschen entfernt sie vor der
   * Sandbox: Dann hat jemand anderes die Hülle geleert, und niemand hat die Worktrees gezählt.
   */
  async function hasOwnWorktrees(folder: AbsolutePath, id: string): Promise<boolean> {
    if ((await folders.kind(folderIn(worktreesFolderName(folder)))) !== 'missing') return true
    const former = folderIn(dirname(folder), sandboxFolderName(id))
    // Neben einer neuen Sandbox gehören sie ihr, und `worktreesLeft` lässt sie.
    return (await folders.kind(folderIn(worktreesFolderName(former)))) !== 'missing' && !(await folders.has(former))
  }

  /** Den Ordner der Worktrees, der beim Umbenennen stehen blieb, wenn dort niemand mehr arbeitet. */
  async function worktreesLeft(
    root: AbsolutePath,
    id: string,
    signal: AbortSignal
  ): Promise<AbsolutePath | 'busy' | undefined> {
    const name = worktreesFolderName(deletedFolderName(id))
    const aside = folderIn(root, name)
    if ((await folders.kind(aside)) !== 'missing') return aside
    const former = folderIn(root, sandboxFolderName(id))
    const path = folderIn(worktreesFolderName(former))
    if ((await folders.kind(path)) === 'missing' || (await folders.has(former))) return
    if ((await workers.look([path], signal)) !== 'free') return 'busy'
    const moved = await folders.move(path, root, name, signal)
    return 'reason' in moved ? 'busy' : moved.path
  }

  /** Endete die App vor dem letzten Zählen, holt es das hier nach. Ob das Löschen jetzt feststeht und vermerkt ist. */
  async function settledNow(folder: AbsolutePath, former: Former, signal: AbortSignal): Promise<boolean> {
    // Blieben die Worktrees am alten Ort, sieht das Zählen sie nicht. Neben einer neuen Sandbox gehören sie ihr.
    if (!(await folders.has(former.path)) && (await folders.kind(former.worktrees)) !== 'missing') return false
    const { firstCommit } = former.marker
    const unchanged = await isUnchanged(changesOf(former.path, { path: folder, firstCommit }), signal)
    return unchanged && settle(files, folder, now())
  }

  /**
   * Bringt ein abgebrochenes Löschen zu Ende, auch für die Daten: Der frühere Lauf kam vielleicht nicht mehr dazu. Stand
   * es noch nicht fest, kommt sie an ihren Platz zurück; geht das nicht, bleibt sie liegen.
   */
  async function finish(root: AbsolutePath, id: string, signal: AbortSignal): Promise<boolean | ListedSandbox> {
    const folder = folderIn(root, deletedFolderName(id))
    const remainder = await remainderAt(folder, id)
    if (!remainder) return false
    if (!remainder.settled) {
      const { marker } = remainder
      const path = folderIn(root, sandboxFolderName(id))
      const before = { id, root, path, worktrees: folderIn(worktreesFolderName(path)), marker }
      if (!(await settledNow(folder, before, signal)))
        return (await moveBack({ folders, report }, before)) ? { path, marker } : false
    }
    const worktrees = await worktreesLeft(root, id, signal)
    if (worktrees === 'busy') return false
    const former = folderIn(root, sandboxFolderName(id))
    if (!(await folders.has(former))) {
      const forget = await planData([former, folderIn(worktreesFolderName(former))])
      const movedTo = remainder.settled ? remainder.movedTo : undefined
      await forget(movedTo && [movedTo, folderIn(worktreesFolderName(movedTo))])
    }
    return discardBoth({ folders, report }, folder, worktrees, signal)
  }

  /** Ob der Rest weg ist, oder die Sandbox, die wieder da ist; `undefined`: Der Name gehört zu keinem Rest. */
  async function clear(
    root: AbsolutePath,
    name: string,
    { signal, staging }: RemainderOptions
  ): Promise<boolean | ListedSandbox | undefined> {
    const deleted = deletedIdOf(name)
    const staged = stagingIdOf(name)
    if (deleted === undefined && staged === undefined) return undefined
    if (signal.aborted) return false
    if (deleted !== undefined) {
      const done = await guard.alone(deleted, () => finish(root, deleted, signal))
      return typeof done === 'object' && 'reason' in done ? false : done
    }
    if (staged === undefined || (await staging?.(staged)) !== true) return false
    return (await folders.discard(folderIn(root, name), { signal })) === 'removed'
  }

  return async function finishRemainders(options: RemainderOptions): Promise<RemainderReport> {
    const done: RemainderReport = { finished: [], remaining: [], restored: [] }
    const root = await folders.resolve(place.root)
    const names = root === undefined ? [] : await folders.names(root)
    if (root === undefined || 'reason' in names) return done
    for (const name of names) {
      // Ein Fehler hält die anderen nicht auf, und was schon zurück ist, steht trotzdem im Bericht.
      const gone = await clear(root, name, options).catch((error: unknown) => {
        report(`${name}: ${String(error)}`)
        return false
      })
      if (typeof gone === 'object') done.restored.push(gone)
      else if (gone !== undefined) done[gone ? 'finished' : 'remaining'].push(name)
    }
    return done
  }
}

/**
 * Die Release-Dateien der Umgebung (ADR 0042): je Fenster beobachten, anlegen und nach dem gezeigten Diff schreiben, nur
 * auf den gelesenen Stand (D8). Mehrere Dateien gehen in einem Schritt: Hat sich eine geändert, schreibt es keine;
 * sonst schreibt es in der Reihenfolge des Aufrufers (Festlegung 8) und nimmt Geschriebenes zurück, wenn es abbricht.
 */
import { childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { DiffView } from '../../shared/git/diff-lines'
import {
  MAX_RELEASE_BYTES,
  type NewRelease,
  type ReleaseChange,
  type ReleaseWriteReason
} from '../../shared/releases/change'
import { releaseFileName } from '../../shared/releases/version'
import { changedRelease, newRelease } from '../../shared/releases/write'
import { lineDiff } from '../../shared/util/line-diff'
import { createSerially } from '../../shared/util/serially'
import { WindowPart, type ScopeOf } from '../page/connection-scope'
import type { Connection } from '../ports/connection'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles, FileReason, Refused } from '../ports/environment-files'
import { planFolder } from './folder'
import { ReleasesOfWindow, type ReleaseWatchParts } from './watch'

interface ReleaseParts extends ReleaseWatchParts {
  files: Pick<EnvironmentFiles, 'list' | 'readText' | 'resolve' | 'kind' | 'update' | 'createExclusive' | 'makeFolder'>
  scopeOf: ScopeOf
  /** Meldet, welchen Basisordner das Board eines Fensters zeigt (`board.watch.onSnapshot`). */
  onBoard(listener: (environment: AbsolutePath, connection: Connection, board: { root: string }) => void): Disposable
}

type WriteRefusal = Refused<ReleaseWriteReason>
/** Eine Ablehnung bei mehreren Dateien; `fileName` nennt die Datei, an der es lag. */
type FileRefusal = WriteRefusal & { fileName: string | null }
interface ReleaseDiff {
  fileName: string
  diff: DiffView
}

const WRITE_REASONS: Partial<Record<FileReason, ReleaseWriteReason>> = {
  changed: 'changed',
  exists: 'exists',
  missing: 'changed',
  outside: 'refused'
}
const refusal = ({ reason }: Refused): WriteRefusal => ({ reason: WRITE_REASONS[reason] ?? 'failed' })

/** Eine Datei mit ihrem gelesenen Text und dem danach. */
interface Step {
  fileName: string
  entry: EntryPath
  hash: string
  before: string
  after: string
}

export function createReleases(parts: ReleaseParts) {
  const { files, scopeOf, rootOf } = parts
  const windows = new WindowPart<ReleasesOfWindow>()
  /** Ein Schreiben je Umgebung zur Zeit: Sonst könnten zwei Fenster einander nach der Prüfung überholen. */
  const serially = createSerially()
  /**
   * Schreibt in der Warteschlange der Umgebung und lässt danach ihre Fenster neu lesen, auch wenn es ablehnte: Dann
   * steht meist ein anderer Stand da als der gezeigte. Das Echo des Wächters liest noch einmal und meldet nichts.
   */
  async function writing<T>(environment: AbsolutePath, run: () => Promise<T>): Promise<T> {
    try {
      return await serially(environment, run)
    } finally {
      windows.all().forEach((window: ReleasesOfWindow) => window.written(environment))
    }
  }
  const board = parts.onBoard((environment, connection, { root }) =>
    windows.find(scopeOf(connection))?.rootShown(environment, root)
  )

  /** Der gelesene Text einer Datei, wenn sie noch den Stand der Änderung hat. */
  async function currentText(
    environment: AbsolutePath,
    entry: EntryPath,
    hash: string
  ): Promise<{ text: string } | WriteRefusal> {
    const read = await files.readText(environment, entry, { maxBytes: MAX_RELEASE_BYTES })
    if ('reason' in read) return refusal(read)
    return read.version === hash ? { text: read.text } : { reason: 'changed' }
  }

  /** Prüft erst den Stand jeder Datei, dann jede Änderung; schreibt nichts. */
  async function planned(
    environment: AbsolutePath,
    changes: readonly ReleaseChange[]
  ): Promise<{ steps: Step[] } | FileRefusal> {
    const folder = planFolder(await rootOf(environment))
    if (folder === undefined) return { reason: 'refused', fileName: null }
    const current: { change: ReleaseChange; entry: EntryPath; text: string }[] = []
    for (const change of changes) {
      const { fileName, hash } = change
      const entry = childEntry(folder, fileName)
      if (entry === undefined || current.some((other) => other.entry === entry))
        return { reason: 'invalid-fields', fileName }
      const read = await currentText(environment, entry, hash)
      if ('reason' in read) return { ...read, fileName }
      current.push({ change, entry, text: read.text })
    }
    const steps: Step[] = []
    for (const { change, entry, text } of current) {
      const { fileName, hash } = change
      const next = changedRelease(text, change)
      if ('reason' in next) return { reason: next.reason, fileName }
      steps.push({ fileName, entry, hash, before: text, after: next.text })
    }
    return { steps }
  }

  /**
   * Schreibt geschriebene Dateien auf ihren Text davor zurück, die letzte zuerst: So steht ein verschobener Eintrag nie
   * in keinem Release. Eine, die nicht mehr so dasteht, wie wir sie schrieben, bleibt; die Namen dieser kommen zurück.
   */
  async function undo(environment: AbsolutePath, done: readonly { step: Step; version: string }[]): Promise<string[]> {
    const left: string[] = []
    for (const { step, version } of done.toReversed()) {
      const result = await files.update(environment, step.entry, () => step.before, { expect: { version } })
      if ('reason' in result) left.unshift(step.fileName)
    }
    return left
  }

  /** Wo ein neues Release liegt und was darin steht, oder warum es nicht geht; schreibt nichts. */
  async function plannedNew(
    environment: AbsolutePath,
    release: NewRelease
  ): Promise<{ folder: EntryPath; entry: EntryPath; fileName: string; text: string } | WriteRefusal> {
    const next = newRelease(release)
    if ('reason' in next) return next
    const fileName = releaseFileName(release.version)
    const folder = planFolder(await rootOf(environment))
    const entry = folder && childEntry(folder, fileName)
    if (!folder || !entry) return { reason: 'refused' }
    const there = await files.kind(environment, entry, { follow: false })
    if (typeof there === 'string') return { reason: 'exists' }
    if (there.reason !== 'missing') return refusal(there)
    return { folder, entry, fileName, text: next.text }
  }

  return {
    /** Ab jetzt meldet das Fenster den Stand der Dateien, sofort und nach jeder Änderung. */
    watch(environment: AbsolutePath, connection: Connection): void {
      windows.of(scopeOf(connection), () => new ReleasesOfWindow(parts)).watch(environment, connection)
    },

    unwatch(connection: Connection): void {
      windows.find(scopeOf(connection))?.dispose()
    },

    /** Der Diff eines neuen Releases, alle Zeilen neu. */
    async previewCreate(environment: AbsolutePath, release: NewRelease): Promise<ReleaseDiff | WriteRefusal> {
      const next = await plannedNew(environment, release)
      return 'reason' in next ? next : { fileName: next.fileName, diff: lineDiff('', next.text) }
    },

    /** Legt das Release an, samt Ordner; überschreibt nie. */
    create: (environment: AbsolutePath, release: NewRelease): Promise<{ ok: true; fileName: string } | WriteRefusal> =>
      writing(environment, async () => {
        const next = await plannedNew(environment, release)
        if ('reason' in next) return next
        const folder = await files.makeFolder(environment, next.folder, { parents: true })
        if (typeof folder === 'object') return refusal(folder)
        const created = await files.createExclusive(environment, next.entry, next.text)
        return 'reason' in created ? refusal(created) : { ok: true, fileName: next.fileName }
      }),

    /** Je Datei der Diff, wenn diese Änderungen geschrieben würden. */
    async preview(
      environment: AbsolutePath,
      changes: readonly ReleaseChange[]
    ): Promise<{ diffs: ReleaseDiff[] } | FileRefusal> {
      const plan = await planned(environment, changes)
      if ('reason' in plan) return plan
      return { diffs: plan.steps.map(({ fileName, before, after }) => ({ fileName, diff: lineDiff(before, after) })) }
    },

    /**
     * Schreibt alle Dateien oder keine: Bricht es mittendrin ab, nimmt es die schon geschriebenen zurück. `written`
     * nennt nur, was sich nicht zurücknehmen ließ.
     */
    save: (
      environment: AbsolutePath,
      changes: readonly ReleaseChange[]
    ): Promise<{ ok: true } | (FileRefusal & { written: string[] })> =>
      writing(environment, async () => {
        const plan = await planned(environment, changes)
        if ('reason' in plan) return { ...plan, written: [] }
        const done: { step: Step; version: string }[] = []
        for (const step of plan.steps) {
          const { fileName, entry, hash, after } = step
          const result = await files.update(environment, entry, () => after, { expect: { version: hash } })
          if ('reason' in result) return { ...refusal(result), fileName, written: await undo(environment, done) }
          done.push({ step, version: result.version })
        }
        return { ok: true }
      }),

    dispose(): void {
      board.dispose()
      windows.dispose()
    }
  }
}

export type Releases = ReturnType<typeof createReleases>

/**
 * Die Anordnung der Felder je Umgebung (app-rahmen/43): in `layouts.json` im
 * Benutzerdatenordner, ein Eintrag je Pfad der Umgebung, `{ version: 1, [Pfad]: Anordnung }`.
 * `version` setzt und prüft `AppData` (dateien/29): Eine neuere Fassung überschreibt es
 * nicht. Geschrieben wird über `AppData` (atomar), gedrosselt nach jeder Änderung und
 * beim Schließen des Fensters (`writer().dispose()` mit dem Bereich des Fensters).
 * Eine fehlende und eine nicht verwendbare Anordnung sind verschiedene Ergebnisse.
 */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { LayoutWriteOutcome } from '../../shared/contract/app'
import * as v from 'valibot'
import { storedLayout, type StoredLayout, type StoredNode } from '../../shared/contract/stored-layout'
import { filledEntry } from '../../shared/contract/values'
import { asObject } from '../../shared/util/as-object'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Logger } from '../ports/logger'

/** So lange sammelt der Schreiber Änderungen, bevor er schreibt. */
export const LAYOUT_WRITE_DELAY_MS = 500

interface Timers {
  setTimeout(run: () => void, ms: number): unknown
  clearTimeout(handle: unknown): void
}

const realTimers: Timers = {
  setTimeout: (run, ms) => setTimeout(run, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>)
}

/** Ein Schreiber je Fenster: Die letzte Anordnung gewinnt; `dispose` schreibt, was noch wartet. */
export interface LayoutWriter {
  /** `null`: Die Umgebung hat keine Anordnung mehr. */
  set(environmentPath: AbsolutePath, layout: StoredLayout | null, ifStored?: StoredLayout): Promise<LayoutWriteOutcome>
  dispose(): void
}

export function createLayoutStore(appData: AppData, log: Pick<Logger, 'error'>, timers: Timers = realTimers) {
  let revision = 0
  const latest = new Map<AbsolutePath, number>()

  /** `null` nur bei einem nachweislich fehlenden Eintrag. */
  function remembered(environmentPath: AbsolutePath): StoredLayout | null | 'unavailable' {
    const data = appData.inspect(APP_FILES.layouts)
    if (data.kind !== 'read') return data.kind === 'missing' ? null : 'unavailable'
    if (!Object.hasOwn(data.value, environmentPath)) return null
    const parsed = v.safeParse(storedLayout, data.value[environmentPath])
    return parsed.success ? parsed.output : 'unavailable'
  }

  function write(environmentPath: AbsolutePath, layout: StoredLayout | null): LayoutWriteOutcome {
    try {
      let updated = false
      appData.update(APP_FILES.layouts, (current) => {
        const next: Record<string, unknown> = { ...asObject(current) }
        if (layout) next[environmentPath] = layout
        else delete next[environmentPath]
        updated = true
        return next
      })
      return updated ? 'stored' : 'failed'
    } catch (error) {
      log.error('layouts.write', error)
      return 'failed'
    }
  }

  function writer(): LayoutWriter {
    let pending:
      | {
          path: AbsolutePath
          layout: StoredLayout | null
          revision: number
          ifStored?: StoredLayout | undefined
          settle(result: LayoutWriteOutcome): void
        }
      | undefined
    let timer: unknown
    let disposed = false

    function flush(): void {
      if (timer !== undefined) timers.clearTimeout(timer)
      timer = undefined
      const due = pending
      pending = undefined
      if (!due) return
      // Ein späteres Dispose eines alten Fensters darf nichts mehr schreiben.
      if (latest.get(due.path) !== due.revision) return due.settle('superseded')
      latest.delete(due.path)
      if (due.ifStored && JSON.stringify(remembered(due.path)) !== JSON.stringify(due.ifStored)) {
        return due.settle('superseded')
      }
      due.settle(write(due.path, due.layout))
    }

    return {
      set(path, layout, ifStored) {
        if (disposed) return Promise.resolve('failed')
        // Eine Korrektur aus dem Laden verdrängt keinen bereits angeforderten Schreibvorgang.
        if (ifStored && latest.has(path)) return Promise.resolve('superseded')
        return new Promise((settle) => {
          // Eine andere Umgebung im selben Fenster: Die vorige wird erst geschrieben.
          if (pending && pending.path !== path) flush()
          else pending?.settle('superseded')
          latest.set(path, ++revision)
          pending = { path, layout, revision, ifStored, settle }
          timer ??= timers.setTimeout(flush, LAYOUT_WRITE_DELAY_MS)
        })
      },
      dispose() {
        disposed = true
        flush()
      }
    }
  }

  return { remembered, writer }
}

export type LayoutStore = ReturnType<typeof createLayoutStore>

/**
 * Die Dateien der gemerkten Anordnung als Einträge. `storedLayout` hat sie beim
 * Lesen geprüft; die Marke entsteht hier mit dem Schema des Vertrags, denn der
 * Typ der Anordnung teilt sich mit der Oberfläche und führt `string`.
 */
function filesOf(node: StoredNode): EntryPath[] {
  if (node.kind === 'split') return node.children.flatMap(filesOf)
  const file = node.content?.kind === 'file' ? v.safeParse(filledEntry, node.content.path) : undefined
  return file?.success ? [file.output] : []
}

/** Die Dateien der Anordnung, die es in der Umgebung nicht mehr als Datei gibt. */
export async function missingFiles(
  files: Pick<EnvironmentFiles, 'kind'>,
  environmentPath: AbsolutePath,
  layout: StoredLayout
): Promise<{ missing: string[]; incomplete?: true }> {
  const paths = filesOf(layout.root)
  const kinds = await fileKinds(files, environmentPath, paths)
  const incomplete = kinds.some(
    (kind) =>
      kind === undefined || (typeof kind === 'object' && !['missing', 'outside', 'not-a-file'].includes(kind.reason))
  )
  return { missing: paths.filter((_path, at) => kinds[at] !== 'file'), ...(incomplete && { incomplete: true }) }
}

/** Die Pfade, die es in der Umgebung nicht mehr als Datei gibt (Zurück und Vor, app-rahmen/44). */
export async function missingPaths(
  files: Pick<EnvironmentFiles, 'kind'>,
  environmentPath: AbsolutePath,
  paths: readonly EntryPath[]
): Promise<string[]> {
  const kinds = await fileKinds(files, environmentPath, paths)
  return paths.filter((_path, at) => kinds[at] !== 'file')
}

function fileKinds(files: Pick<EnvironmentFiles, 'kind'>, environmentPath: AbsolutePath, paths: readonly EntryPath[]) {
  return Promise.all(paths.map((path) => files.kind(environmentPath, path).catch(() => undefined)))
}

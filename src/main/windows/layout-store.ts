/**
 * Die Tabs je Umgebung (app-rahmen/95; früher die eine Anordnung, app-rahmen/43) werden nach Änderungen gedrosselt
 * geschrieben und beim Schließen des Fensters (`writer().dispose()` mit dem Bereich des Fensters). Mit zwei Fenstern
 * eines Ordners gilt, was zuletzt geschrieben wird, also der Stand des zuletzt geschlossenen.
 * Ein fehlender und ein nicht verwendbarer Eintrag sind verschiedene Ergebnisse.
 */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { LayoutWriteOutcome } from '../../shared/contract/app'
import * as v from 'valibot'
import type { StoredLayout, StoredNode } from '../../shared/contract/stored-layout'
import type { RememberedTabs, StoredTabs } from '../../shared/contract/stored-tabs'
import { filledEntry } from '../../shared/contract/values'
import type { WindowProfile } from '../ports/window-profile'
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
  /** `null`: Die Umgebung hat keine gemerkten Tabs mehr. */
  set(environmentPath: AbsolutePath, layout: StoredTabs | null, ifStored?: StoredTabs): Promise<LayoutWriteOutcome>
  dispose(): void
}

export function createLayoutStore(
  layouts: WindowProfile['layouts'],
  log: Pick<Logger, 'error'>,
  timers: Timers = realTimers
) {
  let revision = 0
  const latest = new Map<AbsolutePath, number>()

  /** `null` nur bei einem nachweislich fehlenden Eintrag. */
  function remembered(environmentPath: AbsolutePath): RememberedTabs | null | 'unavailable' {
    return layouts.read(environmentPath)
  }

  function write(environmentPath: AbsolutePath, layout: StoredTabs | null): LayoutWriteOutcome {
    const saved = layouts.save(environmentPath, layout)
    if (saved === true) return 'stored'
    if (saved.reason === 'io') log.error('layouts.write', saved.reason)
    return 'failed'
  }

  function writer(): LayoutWriter {
    let pending:
      | {
          path: AbsolutePath
          layout: StoredTabs | null
          revision: number
          ifStored?: StoredTabs | undefined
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
      if (due.ifStored && JSON.stringify(tabsOf(remembered(due.path))) !== JSON.stringify(due.ifStored)) {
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

const tabsOf = (read: RememberedTabs | null | 'unavailable') => (read && read !== 'unavailable' ? read.tabs : read)

/** Die Anordnungen der gemerkten Tabs; ein gespeicherter Workspace-Tab die, die er zuletzt zeigte (app-rahmen/94). */
function layoutsOf(stored: StoredTabs): StoredLayout[] {
  return stored.tabs.flatMap((tab) => {
    if (tab.kind === 'workspace' || tab.kind === 'saved') return tab.layout ?? []
    return tab.view.kind === 'layout' ? [tab.view.layout] : []
  })
}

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

/** Die Dateien der gemerkten Tabs, die es in der Umgebung nicht mehr als Datei gibt. */
export async function missingFiles(
  files: Pick<EnvironmentFiles, 'kind'>,
  environmentPath: AbsolutePath,
  stored: StoredTabs
): Promise<{ missing: string[]; incomplete?: true }> {
  const paths = [...new Set(layoutsOf(stored).flatMap(({ root }) => filesOf(root)))]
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

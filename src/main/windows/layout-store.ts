/**
 * Die Anordnung der Felder je Umgebung (app-rahmen/43): in `layouts.json` im
 * Benutzerdatenordner, ein Eintrag je Pfad der Umgebung, `{ version: 1, [Pfad]: Anordnung }`.
 * `version` setzt und prüft `AppData` (dateien/29): Eine neuere Fassung überschreibt es
 * nicht. Geschrieben wird über `AppData` (atomar), gedrosselt nach jeder Änderung und
 * beim Schließen des Fensters (`writer().dispose()` mit dem Bereich des Fensters).
 * Eine kaputte Datei oder ein kaputter Eintrag gilt als leer, ohne Meldung.
 */
import { type AbsolutePath, entryPath } from '../../shared/brands'
import * as v from 'valibot'
import { storedLayout, type StoredLayout, type StoredNode } from '../../shared/contract/stored-layout'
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
  set(environmentPath: AbsolutePath, layout: StoredLayout | null): void
  dispose(): void
}

export function createLayoutStore(appData: AppData, log: Pick<Logger, 'error'>, timers: Timers = realTimers) {
  /** Die gemerkte Anordnung der Umgebung; ohne oder bei kaputtem Eintrag `undefined`. */
  function remembered(environmentPath: AbsolutePath): StoredLayout | undefined {
    try {
      const entry = asObject(appData.read(APP_FILES.layouts))[environmentPath]
      return v.is(storedLayout, entry) ? entry : undefined
    } catch (error) {
      log.error('layouts.read', error)
      return undefined
    }
  }

  function write(environmentPath: AbsolutePath, layout: StoredLayout | null): void {
    try {
      appData.update(APP_FILES.layouts, (current) => {
        const next: Record<string, unknown> = { ...asObject(current) }
        if (layout) next[environmentPath] = layout
        else delete next[environmentPath]
        return next
      })
    } catch (error) {
      log.error('layouts.write', error)
    }
  }

  function writer(): LayoutWriter {
    let pending: { environmentPath: AbsolutePath; layout: StoredLayout | null } | undefined
    let timer: unknown
    function flush(): void {
      if (timer !== undefined) timers.clearTimeout(timer)
      timer = undefined
      const due = pending
      pending = undefined
      if (due) write(due.environmentPath, due.layout)
    }
    return {
      set(environmentPath, layout) {
        // Eine andere Umgebung im selben Fenster: Die vorige wird erst geschrieben.
        if (pending && pending.environmentPath !== environmentPath) flush()
        pending = { environmentPath, layout }
        timer ??= timers.setTimeout(flush, LAYOUT_WRITE_DELAY_MS)
      },
      dispose: flush
    }
  }

  return { remembered, writer }
}

export type LayoutStore = ReturnType<typeof createLayoutStore>

function filesOf(node: StoredNode): string[] {
  if (node.kind === 'pane') return node.content.kind === 'file' ? [node.content.path] : []
  return node.children.flatMap(filesOf)
}

/** Die Dateien der Anordnung, die es in der Umgebung nicht mehr als Datei gibt. */
export function missingFiles(
  files: Pick<EnvironmentFiles, 'kind'>,
  environmentPath: AbsolutePath,
  layout: StoredLayout
): Promise<string[]> {
  return missingPaths(files, environmentPath, filesOf(layout.root))
}

/** Die Pfade, die es in der Umgebung nicht mehr als Datei gibt (Zurück und Vor, app-rahmen/44). */
export async function missingPaths(
  files: Pick<EnvironmentFiles, 'kind'>,
  environmentPath: AbsolutePath,
  paths: readonly string[]
): Promise<string[]> {
  const kinds = await Promise.all(
    paths.map((path) => files.kind(environmentPath, entryPath(path)).catch(() => undefined))
  )
  return paths.filter((_path, at) => kinds[at] !== 'file')
}

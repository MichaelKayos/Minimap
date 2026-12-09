/**
 * Die Anordnung der Felder je Umgebung (app-rahmen/43): in `layouts.json` im
 * Benutzerdatenordner, ein Eintrag je Pfad der Umgebung, `{ version: 1, [Pfad]: Anordnung }`.
 * Geschrieben wird über `AppData` (atomar), gedrosselt nach jeder Änderung und
 * beim Schließen des Fensters (`writer().dispose()` mit dem Bereich des Fensters).
 * Eine Datei mit anderer `version` oder kaputtem Inhalt gilt als leer, ohne Meldung.
 */
import * as v from 'valibot'
import { storedLayout, type StoredLayout, type StoredNode } from '../../shared/contract/stored-layout'
import { asObject } from '../../shared/util/as-object'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Logger } from '../ports/logger'

/** Die Fassung von `layouts.json`. */
const VERSION = 1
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
  set(environmentPath: string, layout: StoredLayout | null): void
  dispose(): void
}

export function createLayoutStore(appData: AppData, log: Pick<Logger, 'error'>, timers: Timers = realTimers) {
  /** Die gemerkte Anordnung der Umgebung; ohne, bei anderer Fassung oder kaputtem Eintrag `undefined`. */
  function remembered(environmentPath: string): StoredLayout | undefined {
    try {
      const file = asObject(appData.read(APP_FILES.layouts))
      if (file['version'] !== VERSION) return undefined
      const entry = file[environmentPath]
      return v.is(storedLayout, entry) ? entry : undefined
    } catch (error) {
      log.error('layouts.read', error)
      return undefined
    }
  }

  function write(environmentPath: string, layout: StoredLayout | null): void {
    try {
      appData.update(APP_FILES.layouts, (current) => {
        const before = asObject(current)
        // Eine unbekannte Fassung wird nicht als diese gelesen: Dann beginnt die Datei neu.
        const next: Record<string, unknown> = before['version'] === VERSION ? { ...before } : { version: VERSION }
        if (layout) next[environmentPath] = layout
        else delete next[environmentPath]
        return next
      })
    } catch (error) {
      log.error('layouts.write', error)
    }
  }

  function writer(): LayoutWriter {
    let pending: { environmentPath: string; layout: StoredLayout | null } | undefined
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
  environmentPath: string,
  layout: StoredLayout
): Promise<string[]> {
  return missingPaths(files, environmentPath, filesOf(layout.root))
}

/** Die Pfade, die es in der Umgebung nicht mehr als Datei gibt (Zurück und Vor, app-rahmen/44). */
export async function missingPaths(
  files: Pick<EnvironmentFiles, 'kind'>,
  environmentPath: string,
  paths: readonly string[]
): Promise<string[]> {
  const kinds = await Promise.all(paths.map((path) => files.kind(environmentPath, path).catch(() => undefined)))
  return paths.filter((_path, at) => kinds[at] !== 'file')
}

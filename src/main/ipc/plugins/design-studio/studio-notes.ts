/**
 * Anfragen der Rückmeldungen des Studios (design-studio/15). Es zählt nur die
 * Umgebung des Fensters (S8); geschrieben wird nur hier im Hauptprozess (S2).
 * Nach jedem Schreiben liest der Wächter des Fensters gleich neu.
 */
import type { AbsolutePath } from '../../../../shared/brands'
import { studioNotes, type NoteWriteResult } from '../../../../shared/contract/studio-notes'
import { changeNote, createNote, createNotesWatch, removeNote, restoreNote } from '../../../studio'
import type { GuestTabs } from '../../../chat-preview'
import type { Disposable } from '../../../ports/disposable'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { FileWatcher } from '../../../ports/file-watcher'
import type { Logger } from '../../../ports/logger'
import type { Connection } from '../../../ports/connection'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { ScopeOf } from '../../../page/connection-scope'
import type { AppRouter } from '../../sender'

interface StudioNotesParts {
  files: EnvironmentFiles
  watcher: FileWatcher
  registry: Pick<WindowRegistry, 'environmentOf'>
  scopeOf: ScopeOf
  log: Pick<Logger, 'error'>
  /** Die Uhr beim Anlegen; im Test fest. */
  now?: () => Date
  /** Wartet zwischen zwei Leseversuchen; im Test sofort. */
  wait?: (ms: number) => Promise<void>
  /** Die Aufnahmen eines Bereichs: gehören nach dem Anlegen zur Rückmeldung und gehen mit ihr (design-studio/14). */
  captures?: Pick<GuestTabs, 'linkCapture' | 'removeNoteCaptures'>
}

export function routeStudioNotes(router: AppRouter, parts: StudioNotesParts): Disposable {
  const { files, registry } = parts
  const watch = createNotesWatch({
    files,
    watcher: parts.watcher,
    scopeOf: parts.scopeOf,
    log: parts.log,
    ...(parts.wait && { wait: parts.wait })
  })
  const now = parts.now ?? (() => new Date())

  /** Schreibt in der Umgebung des Fensters und liest danach gleich neu. */
  async function write(
    sender: Connection,
    action: (environment: AbsolutePath) => Promise<NoteWriteResult>
  ): Promise<NoteWriteResult> {
    const environment = registry.environmentOf(sender)?.path
    if (!environment) return { reason: 'no-environment' }
    const result = await action(environment)
    await watch.refresh(sender)
    return result
  }

  return router.area(studioNotes, {
    show: (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) watch.show(environment.path, sender)
    },
    create: ({ captureId, ...input }, sender) =>
      write(sender, async (environment) => {
        const created = await createNote(files, environment, {
          ...input,
          createdAt: now().toISOString(),
          revision: 1,
          review: 'open'
        })
        if (captureId && 'ok' in created) await parts.captures?.linkCapture(environment, captureId, input.id)
        return created
      }),
    change: ({ id, version, ...patch }, sender) =>
      write(sender, (environment) => changeNote(files, environment, id, version, patch)),
    restore: (note, sender) => write(sender, (environment) => restoreNote(files, environment, note)),
    remove: ({ id, version }, sender) =>
      write(sender, async (environment) => {
        const removed = await removeNote(files, environment, { id, version })
        if ('ok' in removed) await parts.captures?.removeNoteCaptures(environment, id)
        return removed
      })
  })
}

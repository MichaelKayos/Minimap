import type { AbsolutePath, EventId } from '../../../shared/brands'
import type { CoreEvent } from '../../../shared/contract/events'
import { readTicket } from '../../../shared/workflow/markdown'
import { relativePath } from '../../../shared/workflow/paths'
import type { WatchedEvent } from '../../../shared/workflows/triggers'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { GitWorkflow } from '../../ports/git'

/** Die Antwort von `events.since`: die Ereignisse nach dem Cursor, oder `expired`. */
type JournalPage = { events: CoreEvent[]; more: boolean } | { reason: 'expired' }

type Since = (cursor: EventId | undefined, keep?: (event: CoreEvent) => boolean) => Promise<JournalPage>

/**
 * Was Auslöser und Warteknoten von der Welt lesen (architecture/129): die Uhr für Zeitpläne und Zeitgeber, den Zustand
 * einer Kurzform (`read`) nur nach einem Ereignis oder einmal beim Öffnen, und das Journal der Ereignisse.
 */
export interface TriggerSources {
  /** Bei einer Lücke den Board-Stand erneuern, ohne daraus einen Auftrag zu erfinden. */
  refreshTickets?: () => void
  accepts?: ((event: CoreEvent) => boolean) | undefined
  now: () => number
  read: (event: WatchedEvent) => Promise<string | undefined>
  /** Die `id` des neuesten Ereignisses, das der Hauptprozess sah: der Cursor einer neuen Aktivierung. */
  latest?: (() => EventId | undefined) | undefined
  /**
   * Nachlesen aus dem Journal, wie eine Verbindung es sieht. Ohne Cursor ab dem ältesten Ereignis, das es hält; mit
   * `keep` nur, was es will (Port `EventJournal`).
   */
  since?: Since | undefined
}

export function projectEvents(
  environment: AbsolutePath,
  files: EnvironmentFiles,
  git: Pick<GitWorkflow, 'head'>
): TriggerSources {
  async function readHead() {
    const result = await git.head(environment)
    if ('value' in result) return result.value.trim()
    // Noch kein Commit: wie eine fehlende Datei. Jeder andere Grund heißt „nicht lesbar“.
    return result.reason === 'no-commit' ? 'missing' : undefined
  }

  async function read(event: WatchedEvent) {
    if (event.kind === 'git') return readHead()
    const path = relativePath(event.path)
    if (!path) return undefined
    const info = await files.stat(environment, path)
    if ('reason' in info) return info.reason === 'missing' ? 'missing' : undefined
    if (info.kind !== 'file') return undefined
    if (event.kind === 'feature') return 'exists'
    if (event.kind === 'file') return JSON.stringify([info.identity, info.stamp])
    const result = await files.readText(environment, path)
    if ('reason' in result) return undefined
    const ticket = readTicket(path, result.text, result.version)
    return ticket?.status === 'ready-for-agent' ? 'ready' : 'other'
  }
  return { now: Date.now, read }
}

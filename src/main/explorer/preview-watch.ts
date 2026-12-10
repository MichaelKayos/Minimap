/**
 * Hält die offene Vorschau aktuell. Die App sieht regelmäßig nach dieser einen
 * Datei. Anders als ein Wächter merkt sie so auch, wenn die Datei ersetzt wird,
 * ihr Ordner verschwindet und wiederkommt oder ein Verweis woanders hinzeigt.
 *
 * Bewusst nicht über den Port `FileWatcher` (technik/121): Der folgt einem
 * Verweis auf dem Weg zur Datei nicht, solange sich an ihr nichts tut, und
 * die Vorschau muss ohnehin das eigene Schreiben der App abwarten. Der
 * Zeitgeber läuft nur, solange eine Vorschau offen ist (höchstens zwei je
 * Fenster), und fragt je Durchgang nur den Stand dieser einen Datei ab.
 */
import type { Page } from '../ports/page'
import { preview as contract } from '../../shared/contract/preview'
import { publish } from '../page/publish'
import { isHtmlFile, type FilePreview, type PreviewSlot, type PreviewUpdate } from '../../shared/explorer'
import { timeOperation } from '../../shared/util/timing'
import { readPreview } from './preview'
import type { PreviewTickets, TicketTarget } from './preview-tickets'
import { framed } from '../../shared/preview-frame'
import type { Logger } from '../ports/logger'
import { WindowPart, type Disposable, type ScopeOf } from '../page/window-scope'
import type { EnvironmentFiles } from '../ports/environment-files'

/** So oft sieht die App nach der Datei. */
const CHECK_MS = 500

/**
 * Ändert sich, sobald sich ändert, was die Vorschau zeigt: der Stand der Datei
 * (`EntryStat.stamp`), sonst der Grund, warum es keinen gibt (fehlt, nach außen).
 */
export async function stateOf(files: EnvironmentFiles, environmentPath: string, entry: string): Promise<string> {
  const found = await files.stat(environmentPath, entry)
  return 'reason' in found ? found.reason : found.stamp
}

/**
 * Meldet den Inhalt und danach jede Änderung. Gibt eine Funktion zum Beenden
 * zurück.
 */
export function watchPreview(
  files: EnvironmentFiles,
  environmentPath: string,
  entry: string,
  show: (preview: FilePreview) => void,
  log: Pick<Logger, 'error'>,
  checkMs = CHECK_MS
): () => void {
  let closed = false
  let timer: NodeJS.Timeout | undefined
  let shown: string | undefined

  async function check(): Promise<void> {
    try {
      // Vor dem Lesen: Was sich währenddessen ändert, fällt beim nächsten Mal auf.
      // Während die App selbst schreibt, bliebe ein Lesen vielleicht halb.
      const { busy, stamp } = files.writing(environmentPath)
      const state = busy ? shown : await stateOf(files, environmentPath, entry)
      if (!closed && state !== shown) {
        const preview = await timeOperation('explorer.preview', () => readPreview(files, environmentPath, entry))
        if (closed) return
        // Hat die App dabei geschrieben, gilt dieses Lesen nicht. Der Stand
        // ändert sich dann ohnehin: Beim nächsten Mal wird neu gelesen.
        const writing = files.writing(environmentPath)
        if (writing.busy || writing.stamp !== stamp) {
          timer = setTimeout(() => void check(), checkMs)
          return
        }
        shown = state
        show(preview)
      }
    } catch (error) {
      log.error(`Vorschau von ${entry}`, error)
    }
    // Erst danach: So überholt kein Lesen das nächste.
    if (!closed) timer = setTimeout(() => void check(), checkMs)
  }
  void check()

  return () => {
    closed = true
    clearTimeout(timer)
  }
}

/**
 * Gibt Updates einer HTML-Datei mit Adresse weiter; alle anderen unverändert
 * und ohne Ticket. Ein Ticket gilt für die ganze Zeit, die diese Hälfte diese
 * Datei zeigt; die Version steigt mit jedem Update (`nextUrl`), damit der
 * Rahmen neu lädt.
 */
export function framedUpdates(
  tickets: Pick<PreviewTickets, 'issueTicket'>,
  target: TicketTarget,
  show: (preview: FilePreview) => void
): { show(preview: FilePreview): void; dispose(): void } {
  if (!isHtmlFile(target.entry)) return { show, dispose: () => undefined }
  const issued = tickets.issueTicket(target)
  return {
    show: (preview) => show(framed(preview, issued.nextUrl())),
    dispose: () => issued.dispose()
  }
}

/** Je Fenster und Hälfte läuft höchstens ein Wächter. Sie enden mit dem Fenster. */
class PreviewsOfWindow implements Disposable {
  readonly slots = new Map<PreviewSlot, () => void>()

  dispose(): void {
    for (const close of this.slots.values()) close()
    this.slots.clear()
  }
}

const previews = new WindowPart<PreviewsOfWindow>()

/** Was `showPreview` braucht: welche Hälfte welche Datei zeigt und womit. */
interface ShownPreview {
  files: EnvironmentFiles
  environmentPath: string
  slot: PreviewSlot
  /** Ohne: Die Hälfte zeigt keine Vorschau mehr. */
  entry: string | undefined
  contents: Page
  scopeOf: ScopeOf
  log: Pick<Logger, 'error'>
  tickets: Pick<PreviewTickets, 'issueTicket'>
}

/**
 * Ab jetzt zeigt diese Hälfte des Fensters die Vorschau der Datei, ohne `entry`
 * keine. Ihr Inhalt kommt sofort, danach bei jeder Änderung.
 */
export function showPreview({ files, environmentPath, slot, entry, contents, scopeOf, log, tickets }: ShownPreview): void {
  const { slots } = previews.of(scopeOf(contents), () => new PreviewsOfWindow())
  slots.get(slot)?.()
  slots.delete(slot)
  if (entry === undefined) return
  const updates = framedUpdates(tickets, { environmentPath, slot, entry }, (preview) => {
    const update: PreviewUpdate = { slot, path: entry, preview }
    publish(contents, contract.update, update)
  })
  const stop = watchPreview(files, environmentPath, entry, updates.show, log)
  // Mit dem Wächter endet auch das Ticket: beim Wechsel der Datei und mit dem Fenster.
  slots.set(slot, () => {
    stop()
    updates.dispose()
  })
}

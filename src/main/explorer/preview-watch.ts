/**
 * Hält die offene Vorschau aktuell. Die App sieht regelmäßig nach dieser einen
 * Datei. Anders als ein Wächter merkt sie so auch, wenn die Datei ersetzt wird,
 * ihr Ordner verschwindet und wiederkommt oder ein Verweis woanders hinzeigt.
 *
 * Bewusst nicht über den Port `FileWatcher` (performance/01): Der folgt einem
 * Verweis auf dem Weg zur Datei nicht, solange sich an ihr nichts tut, und
 * die Vorschau muss ohnehin das eigene Schreiben der App abwarten. Der
 * Zeitgeber läuft nur, solange eine Vorschau offen ist (höchstens zwei je
 * Fenster), und fragt je Durchgang nur den Stand dieser einen Datei ab;
 * solange sie sich nicht ändert, seltener (`poll`, architecture/91).
 */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { Connection } from '../ports/connection'
import { preview as contract } from '../../shared/contract/preview'
import { publish } from '../page/publish'
import { isMarkdownName, isHtmlFile, type FilePreview, type PreviewUpdate } from '../../shared/explorer'
import { framed } from '../../shared/preview-frame'
import type { PaneId } from '../../shared/pane'
import { timeOperation } from '../../shared/util/timing'
import { previewImages, readPreview, type PreviewRead } from './preview'
import type { ImageResources } from '../page/image-resources'
import { renamedMarkdown } from './renamed-markdown'
import type { PreviewTickets, TicketTarget } from './preview-tickets'
import { poll } from '../../shared/util/follow'
import type { Logger } from '../ports/logger'
import type { Disposable } from '../ports/disposable'
import { WindowPart, type ScopeOf } from '../page/connection-scope'
import type { EnvironmentFiles } from '../ports/environment-files'

/** So oft sieht die App nach der Datei, solange sich etwas ändert. */
const CHECK_MS = 500

/**
 * Ändert sich, sobald sich ändert, was die Vorschau zeigt: der Stand der Datei
 * (`EntryStat.stamp`), sonst der Grund, warum es keinen gibt (fehlt, nach außen).
 */
export async function stateOf(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  entry: EntryPath
): Promise<string> {
  const found = await files.stat(environmentPath, entry)
  return 'reason' in found ? found.reason : found.stamp
}

/**
 * Meldet den Inhalt und danach jede Änderung. Gibt eine Funktion zum Beenden
 * zurück. Nachgesehen wird mit `poll`: alle `checkMs`, und seltener, solange
 * sich nichts ändert (architecture/91).
 */
export function watchPreview(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  entry: EntryPath,
  show: (preview: PreviewRead) => void,
  log: Pick<Logger, 'error'>,
  checkMs = CHECK_MS
): () => void {
  let previousIdentity: string | undefined
  let retryingRename = false
  const markdown = isMarkdownName(entry)
  const poller = poll<{ state: string; stamp: number; identity?: string; writable?: boolean }>({
    // Vor dem Lesen: Was sich währenddessen ändert, fällt beim nächsten Mal auf.
    // Während die App selbst schreibt, bliebe ein Lesen vielleicht halb.
    async look() {
      const { busy, stamp } = files.writing(environmentPath)
      if (busy) return undefined
      const found = await files.stat(environmentPath, entry)
      return 'reason' in found
        ? { state: found.reason, stamp }
        : { state: found.stamp, stamp, identity: found.identity, writable: found.writable }
    },
    same: (previous, next) => previous.state === next.state && previous.writable === next.writable,
    async apply({ stamp, identity, writable }, live) {
      const preview = await timeOperation('explorer.preview', () => readPreview(files, environmentPath, entry))
      const lost = markdown && preview.kind === 'unavailable' && preview.reason === 'missing' && previousIdentity
      // Bei einer Umbenennung zwischen stat und Lesen den Stand einmal neu prüfen.
      // Bleibt die Datei unlesbar, muss der Zeitgeber wieder zur Ruhe kommen.
      if (lost && identity === lost && !retryingRename) {
        retryingRename = true
        return false
      }
      retryingRename = false
      const movedTo = lost ? await renamedMarkdown(files, environmentPath, entry, lost) : undefined
      // Hat die App dabei geschrieben, gilt dieses Lesen nicht. Der Stand
      // ändert sich dann ohnehin: Beim nächsten Mal wird neu gelesen.
      const writing = files.writing(environmentPath)
      if (writing.busy || writing.stamp !== stamp) return false
      previousIdentity = preview.kind === 'text' ? identity : undefined
      if (!live()) return true
      if (preview.kind === 'text' && writable === false && markdown) show({ ...preview, readOnly: true })
      else show(movedTo && preview.kind === 'unavailable' ? { ...preview, movedTo } : preview)
      return true
    },
    ms: checkMs,
    failed: (error) => log.error(`Vorschau von ${entry}`, error)
  })
  return () => poller.close()
}

/**
 * Gibt Updates einer HTML-Datei mit Adresse weiter; alle anderen unverändert
 * und ohne Ticket. Ein Ticket gilt für die ganze Zeit, die dieses Feld diese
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

/**
 * Je Fenster und Feld (Slot) läuft höchstens ein Wächter. Er endet, wenn die
 * Oberfläche das Feld ohne Datei meldet (das Feld schließt oder zeigt anderes),
 * spätestens mit dem Fenster.
 */
class PreviewsOfWindow implements Disposable {
  readonly slots = new Map<PaneId, () => void>()
  /** Je Feld die Zahl seiner Meldungen; `begin` erkennt daran eine überholte Anfrage. */
  readonly turns = new Map<PaneId, number>()

  dispose(): void {
    for (const close of this.slots.values()) close()
    this.slots.clear()
    this.turns.clear()
  }
}

/** Was die Vorschau braucht: woher sie liest, wie sie das Fenster der Seite findet und wohin Fehler gehen. */
interface PreviewWatchParts {
  files: EnvironmentFiles
  images: ImageResources
  scopeOf: ScopeOf
  log: Pick<Logger, 'error'>
  /** Dieselben Tickets, die das Schema `minimap-preview:` einlöst. */
  tickets: Pick<PreviewTickets, 'issueTicket'>
}

/** Die Vorschau je Fenster: Der Zusammenbau baut das einmal, so teilen zwei Zusammenbauten keinen Teil (architecture/99). */
export function createPreviewWatch({ files, images, scopeOf, log, tickets }: PreviewWatchParts) {
  const previews = new WindowPart<PreviewsOfWindow>()

  /**
   * Ab jetzt zeigt dieses Feld des Fensters die Vorschau der Datei, ohne `entry`
   * keine: Dann endet sein Wächter, etwa weil das Feld schließt. Ihr Inhalt kommt
   * sofort, danach bei jeder Änderung. Den Slot hat der Vertrag geprüft (`paneId`).
   */
  function showPreview(
    environmentPath: AbsolutePath,
    slot: PaneId,
    entry: EntryPath | undefined,
    contents: Connection
  ): void {
    const { slots } = nextTurn(contents, slot).window
    slots.get(slot)?.()
    slots.delete(slot)
    if (entry === undefined) return
    const updates = framedUpdates(tickets, { environmentPath, slot, entry }, (preview) => {
      const update: PreviewUpdate = { slot, path: entry, preview }
      publish(contents, contract.update, update)
    })
    const shown = previewImages(images.forPage(contents), environmentPath)
    const stop = watchPreview(
      files,
      environmentPath,
      entry,
      (read) => updates.show(shown.show(entry, entry, read)),
      log
    )
    // Mit dem Wächter endet auch das Ticket: beim Wechsel der Datei, mit dem Feld und mit dem Fenster.
    slots.set(slot, () => {
      stop()
      shown.dispose()
      updates.dispose()
    })
  }

  /** Zählt eine Meldung des Feldes; gibt den Bereich des Fensters und die neue Zahl. */
  function nextTurn(contents: Connection, slot: PaneId): { window: PreviewsOfWindow; turn: number } {
    const window = previews.of(scopeOf(contents), () => new PreviewsOfWindow())
    const turn = (window.turns.get(slot) ?? 0) + 1
    window.turns.set(slot, turn)
    return { window, turn }
  }

  /**
   * Eine Anfrage, die erst sucht und dann `showPreview` ruft (die Worktree-Kopie
   * eines Tickets, worktree-management/23). Die Funktion sagt nach dem Warten, ob
   * die Anfrage noch gilt: Hat das Feld inzwischen anderes gemeldet (geschlossen,
   * andere Datei, eine neuere Anfrage), startet sie keinen Wächter mehr.
   */
  function begin(contents: Connection, slot: PaneId): () => boolean {
    const { window, turn } = nextTurn(contents, slot)
    return () => window.turns.get(slot) === turn
  }

  return { showPreview, begin }
}

export type PreviewWatch = ReturnType<typeof createPreviewWatch>

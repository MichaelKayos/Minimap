/**
 * Hält die offene Vorschau aktuell. Die App sieht regelmäßig nach dieser einen
 * Datei. Anders als ein Wächter merkt sie so auch, wenn die Datei ersetzt wird,
 * ihr Ordner verschwindet und wiederkommt oder ein Verweis woanders hinzeigt.
 *
 * Bewusst nicht über den Port `FileWatcher` (technik/121): Der folgt einem
 * Verweis auf dem Weg zur Datei nicht, solange sich an ihr nichts tut, und
 * die Vorschau muss ohnehin das eigene Schreiben der App abwarten. Der
 * Zeitgeber läuft nur, solange eine Vorschau offen ist (höchstens zwei je
 * Fenster), und fragt je Durchgang nur den Stand dieser einen Datei ab;
 * solange sie sich nicht ändert, seltener (`poll`, technik/167).
 */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { Page } from '../ports/page'
import { preview as contract } from '../../shared/contract/preview'
import { publish } from '../page/publish'
import type { FilePreview, PreviewUpdate } from '../../shared/explorer'
import type { PaneId } from '../../shared/pane'
import { timeOperation } from '../../shared/util/timing'
import { readPreview } from './preview'
import { poll } from '../../shared/util/follow'
import type { Logger } from '../ports/logger'
import type { Disposable } from '../ports/disposable'
import { WindowPart, type ScopeOf } from '../page/window-scope'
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
 * sich nichts ändert (technik/167).
 */
export function watchPreview(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  entry: EntryPath,
  show: (preview: FilePreview) => void,
  log: Pick<Logger, 'error'>,
  checkMs = CHECK_MS
): () => void {
  const poller = poll<{ state: string; stamp: number }>({
    // Vor dem Lesen: Was sich währenddessen ändert, fällt beim nächsten Mal auf.
    // Während die App selbst schreibt, bliebe ein Lesen vielleicht halb.
    async look() {
      const { busy, stamp } = files.writing(environmentPath)
      return busy ? undefined : { state: await stateOf(files, environmentPath, entry), stamp }
    },
    same: (previous, next) => previous.state === next.state,
    async apply({ stamp }, live) {
      const preview = await timeOperation('explorer.preview', () => readPreview(files, environmentPath, entry))
      // Hat die App dabei geschrieben, gilt dieses Lesen nicht. Der Stand
      // ändert sich dann ohnehin: Beim nächsten Mal wird neu gelesen.
      const writing = files.writing(environmentPath)
      if (writing.busy || writing.stamp !== stamp) return false
      if (live()) show(preview)
      return true
    },
    ms: checkMs,
    failed: (error) => log.error(`Vorschau von ${entry}`, error)
  })
  return () => poller.close()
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
  }
}

/** Die Vorschau je Fenster: Der Zusammenbau baut das einmal, so teilen zwei Zusammenbauten keinen Teil (technik/177). */
/** Was die Vorschau braucht: woher sie liest, wie sie das Fenster der Seite findet und wohin Fehler gehen. */
interface PreviewWatchParts {
  files: EnvironmentFiles
  scopeOf: ScopeOf
  log: Pick<Logger, 'error'>
}

export function createPreviewWatch({ files, scopeOf, log }: PreviewWatchParts) {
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
    contents: Page
  ): void {
    const { slots } = nextTurn(contents, slot).window
    slots.get(slot)?.()
    slots.delete(slot)
    if (entry === undefined) return
    slots.set(
      slot,
      watchPreview(
        files,
        environmentPath,
        entry,
        (preview) => {
          const update: PreviewUpdate = { slot, path: entry, preview }
          publish(contents, contract.update, update)
        },
        log
      )
    )
  }

  /** Zählt eine Meldung des Feldes; gibt den Bereich des Fensters und die neue Zahl. */
  function nextTurn(contents: Page, slot: PaneId): { window: PreviewsOfWindow; turn: number } {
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
  function begin(contents: Page, slot: PaneId): () => boolean {
    const { window, turn } = nextTurn(contents, slot)
    return () => window.turns.get(slot) === turn
  }

  return { showPreview, begin }
}

export type PreviewWatch = ReturnType<typeof createPreviewWatch>

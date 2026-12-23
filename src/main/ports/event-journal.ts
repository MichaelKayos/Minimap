/**
 * Port „Journal der Ereignisse“ (erweiterungen/15, ADR 0027): der zweite
 * Ausgang des Sinks (`EventOutlet`, `./event-sink`) neben den Abos der
 * Verbindungen. Jedes Ereignis kommt mit Hülle hinein, in der Reihenfolge der
 * Vergabe, auch eigene `ext.<id>.*` der Erweiterungen; `since` liest ab einem Cursor nach. Der Adapter schreibt unter
 * `userData/events/` eine Datei mit JSON-Zeilen je Tag
 * (`adapters/event-journal/`), höchstens 7 Tage und 50 MB.
 *
 * Das Journal ist eine Hilfe für Integrationen, keine Quelle der Wahrheit: Was
 * es nicht mehr oder nie hatte, meldet `since` als `expired`, und der Client
 * liest den Stand neu. `deliver` wirft nicht; ein Fehler beim Schreiben steht
 * im Protokoll.
 */
import type { EventId } from '../../shared/brands'
import type { CoreEvent } from '../../shared/contract/events'
import type { Refused } from '../../shared/file-problem'
import type { Disposable } from './disposable'
import type { EventOutlet } from './event-sink'

/** Ereignisse nach einem Cursor, höchstens `JOURNAL_PAGE` (`shared/contract/events/since.ts`). */
interface JournalPage {
  events: CoreEvent[]
  /** Nach dem letzten gibt es mehr: weiter mit seiner `id` als Cursor. */
  more: boolean
}

/** Die Ereignisse nach dem Cursor, oder `expired`: Er ist abgelaufen oder unbekannt. */
type JournalSinceResult = JournalPage | Refused<'expired'>

export interface EventJournal extends EventOutlet, Disposable {
  /**
   * Was nach dem Ereignis `cursor` kam, in der Reihenfolge; das Ereignis selbst nicht. Mit `keep` nur, was es will,
   * und nur das zählt für die Seite; der Cursor darf auch auf ein ausgelassenes zeigen (erweiterungen/16: eigene
   * Ereignisse einer Erweiterung, die sie nicht mehr erklärt). Ohne Cursor ab dem ältesten Ereignis, das es hält
   * (architecture/126: der erste Aufruf von `events_since`); das ist nie `expired`.
   */
  since(cursor: EventId | undefined, keep?: (event: CoreEvent) => boolean): Promise<JournalSinceResult>
}

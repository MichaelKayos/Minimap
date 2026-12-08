/**
 * Ein Muster für Meldungen (U8): Was zu einem Fenster gehört, zeigt das Fenster
 * als Hinweis. Ein Dialog des Systems kommt nur, wenn kein Fenster mehr da ist.
 */
import { app as contract, type WindowNotice } from '../shared/contract/app'
import { publish } from './ipc/publish'
import type { Page } from './ports/page'
import { dialogHost } from './system-host'

/** `page`: die Seite des Fensters, zu dem die Meldung gehört. */
export function showNotice(page: Pick<Page, 'isDestroyed' | 'send'> | null | undefined, notice: WindowNotice): void {
  if (page && !page.isDestroyed()) {
    publish(page, contract.notice, notice)
    return
  }
  void dialogHost().message(null, { kind: 'error', message: notice.message, ...(notice.detail ? { detail: notice.detail } : {}) })
}

/** Der Text eines Fehlers für `detail`. */
export const detailOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/**
 * Ein Muster für Meldungen (U8): Was zu einem Fenster gehört, zeigt das Fenster
 * als Hinweis. Ein Dialog des Systems kommt nur, wenn kein Fenster mehr da ist.
 */
import { app as contract, type WindowNotice } from '../../shared/contract/app'
import { messages } from '../../shared/i18n/current'
import { publish } from './publish'
import type { WindowConnection } from '../ports/connection'
import type { DialogHost } from '../ports/host-dialog'

/** `page`: die Seite des Fensters, zu dem die Meldung gehört. `dialog`: ohne Fenster der Dialog des Systems. */
export function showNotice(
  dialog: Pick<DialogHost, 'message'>,
  page: Pick<WindowConnection, 'isClosed' | 'send'> | null | undefined,
  notice: WindowNotice
): void {
  if (page && !page.isClosed()) {
    publish(page, contract.notice, notice)
    return
  }
  void dialog.message(null, {
    kind: 'error',
    message: notice.message,
    ...(notice.detail ? { detail: notice.detail } : {})
  })
}

/** Der Text eines Fehlers für `detail`. */
export const detailOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** Der Hinweis, wenn der Handler einer Nachricht scheitert (`onMessageFailed` des Routers): im Fenster, aus dem sie kam. */
export function messageFailedNotice(dialog: Pick<DialogHost, 'message'>) {
  return (page: Pick<WindowConnection, 'isClosed' | 'send'> | null | undefined, error: unknown): void =>
    showNotice(dialog, page, { message: messages().failures.router.messageFailed, detail: detailOf(error) })
}

/**
 * Ein Muster für Meldungen (U8): Was zu einem Fenster gehört, zeigt das Fenster
 * als Hinweis. Ein Dialog des Systems kommt nur, wenn kein Fenster mehr da ist.
 */
import { BrowserWindow } from 'electron'
import { app as contract, type WindowNotice } from '../shared/contract/app'
import { publish } from './ipc/publish'
import type { Page } from './ports/page'
import { showMessage } from './message-box'

/** `target`: das Fenster oder seine Seite, zu der die Meldung gehört. */
export function showNotice(target: BrowserWindow | Page | null | undefined, notice: WindowNotice): void {
  const contents = target instanceof BrowserWindow ? (target.isDestroyed() ? undefined : target.webContents) : target
  if (contents && !contents.isDestroyed()) {
    publish(contents, contract.notice, notice)
    return
  }
  void showMessage(null, { type: 'error', message: notice.message, ...(notice.detail ? { detail: notice.detail } : {}) })
}

/** Der Text eines Fehlers für `detail`. */
export const detailOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

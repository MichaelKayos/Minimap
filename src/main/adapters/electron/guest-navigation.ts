/**
 * Das Ende einer Navigation eines Gastes (design-studio/10, 11): Dokument, Scheitern
 * oder Ende ohne neues Dokument. Eine Hauptrahmen-Navigation, die die Quellpolicy
 * anhält, endet als `blocked-origin` statt als leerer Erfolg (S1).
 */
import type { WebContents } from 'electron'
import type { BrowserReason } from '../../../shared/browser'
import { blockedLoadReason } from '../../../shared/browser-policy'
import type { Refused } from '../../../shared/file-problem'
import type { DocumentRef } from '../../ports/browser-host'

/** So lange wartet eine Navigation auf ihr Dokument; ein langsamer Dev-Server braucht Zeit. */
const NAVIGATION_LIMIT_MS = 30_000
/** Chromium: Navigation abgebrochen, etwa durch eine neue, `stop` oder einen angehaltenen Redirect. */
const ERR_ABORTED = -3

type Answer<T> = T | Refused<BrowserReason>

/** Wer gerade auf eine Navigation wartet und von einer angehaltenen Hauptrahmen-Navigation hören will. */
export type BlockListeners = Set<() => void>

/** Wartet auf das Dokument einer Navigation, ihr Scheitern, ihr Anhalten durch die Policy oder ihr Ende. */
export function settleNavigation(
  contents: WebContents,
  ref: () => DocumentRef,
  blocks: BlockListeners,
  start: () => void
): Promise<Answer<DocumentRef>> {
  return new Promise((resolve) => {
    const current = () => done(ref())
    const inPage = (_event: unknown, _url: string, isMainFrame: boolean) => {
      if (isMainFrame) current()
    }
    const failed = (_event: unknown, code: number, _text: string, _url: string, isMainFrame: boolean) => {
      if (isMainFrame && code !== ERR_ABORTED) done({ reason: blockedLoadReason(code) ?? 'failed' })
    }
    const blocked = () => done({ reason: 'blocked-origin' })
    const crash = () => done({ reason: 'crashed' })
    const gone = () => done({ reason: 'gone' })
    const timer = setTimeout(() => done({ reason: 'timeout' }), NAVIGATION_LIMIT_MS)
    function done(answer: Answer<DocumentRef>): void {
      clearTimeout(timer)
      blocks.delete(blocked)
      contents.off('did-navigate', current)
      contents.off('did-navigate-in-page', inPage)
      contents.off('did-fail-load', failed)
      contents.off('did-stop-loading', current)
      contents.off('render-process-gone', crash)
      contents.off('destroyed', gone)
      resolve(answer)
    }
    blocks.add(blocked)
    contents.on('did-navigate', current)
    contents.on('did-navigate-in-page', inPage)
    contents.on('did-fail-load', failed)
    contents.on('did-stop-loading', current)
    contents.on('render-process-gone', crash)
    contents.on('destroyed', gone)
    try {
      start()
    } catch {
      done({ reason: 'failed' })
    }
  })
}

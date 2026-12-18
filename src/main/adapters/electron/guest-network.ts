import type { Session } from 'electron'
import { devOriginOf } from '../../../shared/browser-policy'
import type { NetworkNotice } from '../../ports/browser-host'
import type { Disposable } from '../../ports/disposable'

interface Request {
  id: number
  webContentsId?: number
  method: string
  url: string
}
interface Watch {
  id: number
  pending: Set<number>
}
const methods = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'])
function pathOf(address: string, origin: string) {
  try {
    const url = new URL(address)
    if (url.origin !== origin || url.username || url.password || url.pathname.length > 256) return
    const path = decodeURIComponent(url.pathname)
    if (
      /[%?#@]|authorization|credential|cookie|secret|password|token|api[_-]?key|bearer|private key|github_pat_|gh[pousr]_|sk[-_]|xox[baprs]-|[a-zA-Z0-9._-]{40}/i.test(
        path
      )
    )
      return
    return url.pathname
  } catch {
    return
  }
}

// Der vorhandene Filter meldet ausschließlich die Kennungen erlaubter Anfragen.
// Die passiven Endmeldungen gelten nur innerhalb einer Freigabe und ihres Gastes.
export function guestNetwork() {
  const watches = new WeakMap<Session, Watch>()
  function started(session: Session, id: number, contents: number | undefined) {
    const current = watches.get(session)
    if (!current || current.id !== contents) return
    if (current.pending.size >= 128) current.pending.delete(current.pending.values().next().value!)
    current.pending.add(id)
  }
  function watch(
    session: Session,
    id: number,
    origin: string,
    receive: (item: NetworkNotice) => void
  ): Disposable | undefined {
    if (watches.has(session) || typeof devOriginOf(origin) !== 'string') return
    const current = { id, pending: new Set<number>() }
    const { webRequest } = session
    function finish(data: Request, status: NetworkNotice['status']) {
      if (watches.get(session) !== current || data.webContentsId !== id || !current.pending.delete(data.id)) return
      const path = pathOf(data.url, origin)
      if (path && methods.has(data.method)) receive({ method: data.method, status, path })
    }
    webRequest.onCompleted((data) =>
      finish(data, data.statusCode >= 100 && data.statusCode <= 599 ? data.statusCode : 'failed')
    )
    webRequest.onErrorOccurred((data) => finish(data, 'failed'))
    watches.set(session, current)
    return {
      dispose() {
        if (watches.get(session) !== current) return
        watches.delete(session)
        current.pending.clear()
        webRequest.onCompleted(null)
        webRequest.onErrorOccurred(null)
      }
    }
  }
  return { started, watch }
}

/** Die Berichte der offenen Projekte, ein geöffneter und seine Tickets (remote-control/143). Beim Wiederkommen steht das zuletzt Gelesene sofort da. */
import { onScopeDispose, ref } from 'vue'
import type { RemoteLinked } from '../../../../shared/remote/about'
import type { RemotePage, RemotePageList, RemotePageTicket } from '../../../../shared/remote/pages'
import { allowPages, listPages, readPage, readPageTicket, type PageProblem } from '../api/pages'
import type { LinkRef } from '../../../../shared/sessions/chat-links'
import { readLinked } from '../api/about'
import { readPullTicket } from '../api/pulls'
import type { Send, Unread } from '../api/sessions'
import { useConnection } from './use-connection'
import { useRecent } from './use-recent'
import { useRepeat } from './use-repeat'
import { useSureGone } from './use-sure-gone'

const EVERY_MS = 10_000

/** Liest immer wieder, bis die Ansicht geht; `gone`: Das gibt es nicht mehr. */
function useReading<T extends object>(
  of: readonly [kind: string, ...id: string[]],
  ask: (send: Send, left: AbortSignal) => Promise<T | Unread | { reason: 'unavailable' }>,
  gone?: () => void
) {
  const { send, paired } = useConnection()
  const { value, fresh, take, forget } = useRecent<T>(...of)
  /** Der letzte Versuch brachte nichts; Gelesenes bleibt stehen. */
  const failed = ref(false)
  const left = new AbortController()
  const refresh = useRepeat(
    () => paired.value && !left.signal.aborted,
    () => EVERY_MS,
    async () => {
      const read = await ask(send, left.signal)
      if (left.signal.aborted) return
      const lost = !!gone && 'reason' in read && read.reason === 'gone'
      failed.value = 'reason' in read && !lost
      if (lost) return missing()
      if ('reason' in read) return
      found()
      // Die Adresse einer eigenen Seite gilt nur eine Weile und nur mit der Erlaubnis; eine alte zeigte einen Fehler.
      take(read as T, !('draft' in read))
    }
  )
  const { missing, found } = useSureGone(() => {
    forget()
    gone?.()
  }, refresh)
  onScopeDispose(() => left.abort())
  return { value, fresh, failed, refresh }
}

export function usePageList() {
  const { send } = useConnection()
  const { value: list, fresh, failed, refresh } = useReading<RemotePageList>(['pages'], listPages)
  const saving = ref(false)
  /** Woran das Erlauben oder Zurücknehmen zuletzt scheiterte. */
  const problem = ref<{ project: string; reason: PageProblem }>()
  async function allow(project: string, on: boolean): Promise<void> {
    saving.value = true
    problem.value = undefined
    const reason = await allowPages(send, { project, on })
    if (reason) problem.value = { project, reason }
    await refresh()
    saving.value = false
  }
  return { list, fresh, failed, refresh, saving, problem, allow }
}

export const usePage = (id: string, gone: () => void) =>
  useReading<RemotePage>(['page', id], (send, left) => readPage(send, id, left), gone)
export const usePageTicket = (page: string, ticket: string, gone: () => void) =>
  useReading<RemotePageTicket>(['ticket', page, ticket], (send, left) => readPageTicket(send, page, ticket, left), gone)
/** Eines der Tickets eines Pull Requests (remote-control/532); `path`: im Projekt. */
export const usePullTicket = (pull: string, path: string, gone: () => void) =>
  useReading<{ title: string; text: string }>(
    ['pull-ticket', pull, path],
    (send, left) => readPullTicket(send, pull, path, left),
    gone
  )
export const useLinked = (session: string, link: LinkRef, gone: () => void) =>
  useReading<RemoteLinked>(
    ['link', session, link.kind, link.id],
    (send, left) => readLinked(send, session, link, left),
    gone
  )

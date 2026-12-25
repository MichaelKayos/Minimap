/**
 * Der Start einer Session. Er lebt so lange wie die Seite, nicht wie das Formular: Wer es verlässt, während der Rechner
 * noch einen Worktree einrichtet, erfährt das Ergebnis trotzdem.
 */
import { reactive, ref, shallowRef } from 'vue'
import type { RemoteRow, RemoteStart } from '../../../../shared/remote'
import { startSession, type StartProblem } from '../api/starts'
import { useConnection } from './use-connection'

/** Zu welchem Formular ein Start gehört: der fortgesetzten Session, dem Pull Request oder, leer, „Neue Session“. */
const formOf = ({ source, folder }: Pick<RemoteStart, 'source' | 'folder'>): string =>
  source?.session ?? (typeof folder === 'object' ? folder.pull : '')

/** `linked`: ob die Session mit ihrem Pull Request verknüpft ist; ohne Pull Request immer. */
export function useNewSession(done: (row: RemoteRow, linked: boolean) => void) {
  const { send } = useConnection()
  /** Die nicht abgeschickten Aufträge je Formular. */
  const drafts = reactive(new Map<string, string>())
  /** Das Formular des letzten Starts. */
  const form = ref('')
  const starting = ref(false)
  const problem = shallowRef<StartProblem>()
  /** Ein Aufruf mit offenem Ausgang: Dieselbe Eingabe fragt mit derselben Kennung nach, statt neu zu beginnen. */
  let open: { order: string; request: string } | undefined
  let run = 0

  async function start(order: Omit<RemoteStart, 'request'>): Promise<void> {
    if (starting.value) return
    const own = ++run
    starting.value = true
    problem.value = undefined
    form.value = formOf(order)
    const key = JSON.stringify(order)
    if (open?.order !== key) open = { order: key, request: crypto.randomUUID() }
    const result = await startSession(send, { ...order, request: open.request })
    if (own !== run) return
    starting.value = false
    if ('row' in result) {
      open = undefined
      drafts.delete(formOf(order))
      done(result.row, !result.unlinked)
      return
    }
    if (result.reason !== 'unconfirmed') open = undefined
    problem.value = result
  }

  /** Vergisst alles, etwa wenn das Gerät nicht mehr gekoppelt ist. */
  function reset(): void {
    run++
    open = undefined
    starting.value = false
    problem.value = undefined
    drafts.clear()
  }
  return { drafts, form, starting, problem, start, reset }
}

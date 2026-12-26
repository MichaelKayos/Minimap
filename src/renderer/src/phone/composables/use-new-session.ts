/**
 * Der Start einer Session. Er lebt so lange wie die Seite, nicht wie das Formular: Wer es verlässt, während der Rechner
 * noch einen Worktree einrichtet, erfährt das Ergebnis trotzdem.
 */
import { reactive, ref, shallowRef } from 'vue'
import type { RemoteRow, RemoteStart } from '../../../../shared/remote'
import { startSession, type StartProblem } from '../api/starts'
import { useConnection } from './use-connection'

type Order = Omit<RemoteStart, 'request'>

/** Das Eingabefeld, das aus einem Gespräch einen neuen Chat beginnt; `session`: der Chat, bei dem es steht. */
export const treeForm = (session: string): string => `tree ${session}`

/** Zu welchem Formular ein Start gehört: der fortgesetzten Session, dem Pull Request oder, leer, „Neue Session“. */
const formOf = ({ source, folder }: Order): string => source?.session ?? (typeof folder === 'object' ? folder.pull : '')

/** `linked`: ob die Session mit ihrem Pull Request verknüpft ist; ohne Pull Request immer. */
export function useNewSession(done: (row: RemoteRow, linked: boolean) => void, kept: [string, string][] = []) {
  const { send } = useConnection()
  /** Die nicht abgeschickten Aufträge je Formular, anfangs die von vor dem Neuladen. */
  const drafts = reactive(new Map<string, string>(kept))
  /** Das Formular des letzten Starts. */
  const form = ref('')
  const starting = ref(false)
  const problem = shallowRef<StartProblem>()
  /** Ein Aufruf mit offenem Ausgang: Dieselbe Eingabe fragt mit derselben Kennung nach, statt neu zu beginnen. */
  let open: { order: string; request: string } | undefined
  let run = 0

  /**
   * `order` darf den Rechner erst nach seinem Angebot fragen. `true`: Der Chat hat begonnen.
   * `of`: das Formular, wenn der Auftrag es nicht nennt.
   */
  async function start(order: Order | (() => Promise<Order | StartProblem>), of?: string): Promise<boolean> {
    if (starting.value) return false
    const own = ++run
    starting.value = true
    problem.value = undefined
    form.value = of ?? (typeof order === 'function' ? '' : formOf(order))
    const wanted = typeof order === 'function' ? await order() : order
    if (own !== run) return false
    if ('reason' in wanted) {
      starting.value = false
      problem.value = wanted
      return false
    }
    const key = JSON.stringify(wanted)
    if (open?.order !== key) open = { order: key, request: crypto.randomUUID() }
    const result = await startSession(send, { ...wanted, request: open.request })
    if (own !== run) return false
    starting.value = false
    if ('row' in result) {
      open = undefined
      // Chat und Mindmap teilen sich ein Formular: Ein Text, der nicht mitging, bleibt stehen.
      if (of === undefined || drafts.get(of)?.trim() === wanted.prompt) drafts.delete(form.value)
      done(result.row, !result.unlinked)
      return true
    }
    if (result.reason !== 'unconfirmed') open = undefined
    problem.value = result
    return false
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

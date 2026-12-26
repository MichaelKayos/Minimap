/** Einen Pull Request dem Autopiloten übergeben, zurücknehmen oder ihn weiterarbeiten lassen: der Auftrag und warum er scheiterte. */
import { ref } from 'vue'
import type { HandoverMove, HandoverRefusal } from '../../../../shared/pull-request-handover'
import { handOver } from '../api/pulls'
import { useConnection } from './use-connection'

/** `changed`: liest den Pull Request neu; der Knopf bleibt so lange gesperrt. */
export function useHandover(changed: () => Promise<void>) {
  const { send } = useConnection()
  const running = ref(false)
  const problem = ref<HandoverRefusal>()

  async function hand(pull: string, move: HandoverMove): Promise<void> {
    if (running.value) return
    running.value = true
    problem.value = undefined
    problem.value = await handOver(send, { pull, move })
    await changed()
    running.value = false
  }
  return { running, problem, hand }
}

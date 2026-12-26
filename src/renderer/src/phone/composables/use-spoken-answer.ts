/** Die fertige Antwort, einmal vorgelesen; während sie wächst, stünde sonst jedes Wort einzeln an. */
import { ref, watch, type Ref } from 'vue'
import type { RemoteHistory, RemoteRow } from '../../../../shared/remote'
import { shortened } from '../../../../shared/util/cut-text'

/** So viel von einer Antwort liest der Bildschirmleser von selbst vor. */
const ANNOUNCED_CHARS = 400

export function useSpokenAnswer(
  status: Readonly<Ref<RemoteRow['status']>>,
  history: Readonly<Ref<RemoteHistory | undefined>>
): Readonly<Ref<string>> {
  const finished = ref('')
  watch(status, (now, before) => {
    const last = history.value?.entries.at(-1)
    const ends = before === 'running' && now !== 'running' && last?.kind === 'message' && last.role === 'assistant'
    finished.value = ends ? shortened(last.text, ANNOUNCED_CHARS) : ''
  })
  return finished
}

/**
 * Die Verbindung dieses Handys mit dem Rechner: koppeln, Anfragen mit dem Zugang, und ob der Rechner antwortet. Einmal
 * je Seite gebaut (`main.ts`), jede Ansicht holt sie mit `useConnection`.
 */
import { computed, inject, ref, type InjectionKey } from 'vue'
import { remotePaths } from '../../../../shared/remote'
import { follow, request, type Answer } from '../api/client'
import type { Invitation } from '../pairing/invitation'
import { storedToken, storeToken } from '../token-store'

/** Was beim Koppeln schiefging: Code falsch oder Zugang widerrufen, oder der Rechner antwortet nicht. */
type PairingProblem = 'denied' | 'offline'

/** Ein kürzeres Funkloch bleibt unerwähnt; beim Lesen fragt die Seite ohnehin gleich noch einmal. */
const GAP_MS = 3_000

export function createConnection(scope: string) {
  const token = ref('')
  const problem = ref<PairingProblem>()
  const pairing = ref(false)
  /** Ein Code aus dem QR-Code, der noch auf ein Ja in diesem Browser wartet. */
  const offered = ref('')
  /** Der Browser hat den Zugang nicht behalten. */
  const unsaved = ref(false)
  const online = ref(true)
  /** Die letzte Antwort blieb aus; anders als `online` gilt das schon ab dem kürzesten Funkloch. */
  const cut = ref(false)
  /** Wann der Rechner zuletzt geantwortet hat (ms seit 1970). */
  const seenAt = ref<number>()
  const device = ref({ label: '', control: false, start: false, pulls: false, inbox: false })
  const streams = ref(0)

  let missing: ReturnType<typeof setTimeout> | undefined
  /** `awaited`: Jemand wartet auf diese Antwort; dann zählt schon die erste, die ausbleibt. */
  function heard(answer: Answer, awaited = true): void {
    cut.value = 'reason' in answer
    if (!cut.value) {
      clearTimeout(missing)
      missing = undefined
      online.value = true
      seenAt.value = Date.now()
    } else if (awaited || seenAt.value === undefined) online.value = false
    else missing ??= setTimeout(() => (online.value = false), GAP_MS)
  }

  async function send(path: string, body?: unknown, left?: AbortSignal): Promise<Answer> {
    const used = token.value
    // Abgemeldet, während ein Auftrag noch nachfragt.
    if (!used) return { reason: 'offline' }
    const answer = await request(used, path, body, left)
    // Eine abgebrochene Anfrage sagt nichts über die Verbindung.
    if (used !== token.value || left?.aborted) return answer
    heard(answer, body !== undefined)
    // Abgelaufen oder am Rechner entfernt: neu koppeln.
    if ('status' in answer && answer.status === 401) {
      token.value = ''
      problem.value = 'denied'
    }
    return answer
  }

  async function followTopic(topic: string, signal: AbortSignal, changed: () => void): Promise<void> {
    let opened = false
    const open = (info: typeof device.value): void => {
      opened = true
      streams.value++
      device.value = info
    }
    await follow(token.value, topic, signal, { open, changed })
    if (opened) streams.value--
  }

  /** Tauscht den Einmalcode gegen einen Zugang. Gilt er nicht mehr, zählt der schon gemerkte Zugang. */
  async function pair(code: string): Promise<void> {
    if (pairing.value) return
    pairing.value = true
    problem.value = undefined
    const answer = await request(code, remotePaths.pair, {})
    pairing.value = false
    heard(answer)
    if ('reason' in answer) {
      problem.value = answer.reason
      return
    }
    offered.value = ''
    const paired = answer.status === 200
    if (paired) unsaved.value = !storeToken(scope, answer.text)
    token.value = paired ? answer.text : storedToken(scope)
    if (!token.value) problem.value = 'denied'
  }

  /**
   * Beim Öffnen: mit dem Code aus dem QR-Code koppeln, sonst mit dem gemerkten Zugang weiter. `ask`: Den Code nicht
   * einlösen, sondern anbieten, weil dieser Browser vielleicht nicht der ist, in dem man bleibt.
   */
  function start({ code, ask }: Invitation): Promise<void> | void {
    if (code && !ask) return pair(code)
    offered.value = code
    token.value = storedToken(scope)
  }

  /** Vergisst den Zugang in diesem Browser. */
  function leave(): void {
    storeToken(scope, '')
    token.value = ''
  }

  return {
    leave,
    paired: computed(() => token.value !== ''),
    live: computed(() => streams.value > 0),
    problem,
    pairing,
    offered,
    unsaved,
    online,
    cut,
    seenAt,
    device,
    start,
    pair,
    send,
    follow: followTopic
  }
}

type Connection = ReturnType<typeof createConnection>
export const connectionKey: InjectionKey<Connection> = Symbol('connection')

export function useConnection(): Connection {
  const connection = inject(connectionKey)
  if (!connection) throw new Error('Keine Verbindung: main.ts stellt sie bereit.')
  return connection
}

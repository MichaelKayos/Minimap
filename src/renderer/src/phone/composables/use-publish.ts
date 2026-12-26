/** Der Draft-PR einer Idee auf dieser Seite: wohin er ginge, der Auftrag und warum er scheiterte. */
import { computed, ref, shallowRef, watch } from 'vue'
import type { IdeaPlace, RemotePublication } from '../../../../shared/remote/publish'
import { publishIdea, readPlace, type PublishProblem } from '../api/ideas'
import { useConnection } from './use-connection'

/** `shown`: was der Rechner zum Pull Request sagt; ohne ist die Session keine Idee. */
export function usePublish(id: string, shown: () => RemotePublication | undefined) {
  const { send, device, online } = useConnection()
  const place = shallowRef<IdeaPlace>()
  const unread = ref<PublishProblem>()
  const failed = ref<PublishProblem>()
  const sending = ref(false)
  /** Bleibt, bis die Antwort feststeht: Derselbe Aufruf legt nicht zweimal an. */
  let request = crypto.randomUUID()
  const number = computed(() => shown()?.number)
  const running = computed(() => sending.value || !!shown()?.running)
  const problem = computed(() => (running.value ? undefined : (failed.value ?? shown()?.problem ?? unread.value)))
  const allowed = computed(() => device.value.start)
  /** Gebraucht, solange es noch keinen gibt oder er nicht den letzten Stand hat. */
  const wanted = computed(() => allowed.value && !!shown() && (!number.value || !!shown()?.problem))

  async function load(): Promise<void> {
    place.value = undefined
    unread.value = undefined
    const read = await readPlace(send, id)
    if (!('reason' in read)) place.value = read
    else unread.value = read.reason === 'offline' || read.reason === 'failed' ? 'unconfirmed' : read.reason
  }
  watch(
    [wanted, online],
    ([on, reachable]) => {
      if (on && reachable && !place.value) void load()
    },
    { immediate: true }
  )

  async function publish(): Promise<void> {
    if (sending.value || !place.value) return
    sending.value = true
    failed.value = undefined
    const { repository, isPublic } = place.value
    const result = await publishIdea(send, { request, id, repository, isPublic })
    if (result !== 'unconfirmed') request = crypto.randomUUID()
    failed.value = result
    sending.value = false
    // Der Nutzer stimmt dem neuen Ziel zu, nicht dem alten.
    if (result === 'changed') void load()
  }
  return { allowed, place, number, running, problem, load, publish }
}

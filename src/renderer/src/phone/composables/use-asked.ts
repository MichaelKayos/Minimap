/**
 * Die Anfrage, die gerade zu beantworten ist (remote-control/56). Der Agent stellt oft mehrere nacheinander: Eine
 * beantwortete bleibt darum kurz stehen, bis die nächste da ist, sonst spränge der untere Rand bei jeder hin und her.
 */
import { computed, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import type { RemoteRequest, RemoteView } from '../../../../shared/remote'

/** So lange wartet der untere Rand nach einer Antwort auf die nächste Anfrage. */
export const NEXT_MS = 1200

const keyOf = ({ requestId, actionId }: RemoteRequest): string => `${requestId} ${actionId}`

/** `decided`: Hier wurde eine Anfrage beantwortet. */
export function useAsked(view: Readonly<Ref<RemoteView | undefined>>, decided: Readonly<Ref<boolean>>) {
  const open = computed(() => (view.value?.control ? view.value.requests?.[0] : undefined))
  const held = shallowRef<RemoteRequest>()
  let timer: ReturnType<typeof setTimeout> | undefined
  function release(): void {
    clearTimeout(timer)
    held.value = undefined
  }
  watch(open, (now, before) => {
    if (now) return release()
    if (!before || !decided.value || view.value?.status !== 'running') return
    held.value = before
    timer = setTimeout(release, NEXT_MS)
  })
  // Endet der Lauf, folgt keine mehr.
  watch(
    () => view.value?.status,
    (status) => status !== 'running' && release()
  )
  onScopeDispose(release)
  const request = computed(() => open.value ?? held.value)
  return {
    request,
    requestKey: computed(() => (request.value ? keyOf(request.value) : '')),
    /** Sie ist beantwortet und steht nur noch da. */
    answered: computed(() => !open.value && !!held.value)
  }
}

/** Welcher Knopf gedrückt ist, bis die Antwort ankam oder scheiterte. */
export function usePressed<T extends string>(locked: () => boolean) {
  const pressed = ref<T>()
  watch(locked, (now) => {
    if (!now) pressed.value = undefined
  })
  return pressed as Ref<T | undefined>
}

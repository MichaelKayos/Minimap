/**
 * Der Dialog „In neuem Chat fortsetzen“ (M15, Ticket 70; D07, D22, D37, D41). Er liest den
 * Grundkontext als Text, den der Nutzer prüft und redigiert, und lässt Ziel und Arbeitsstand wählen.
 * Abbrechen schreibt nichts. „Neuen Entwurf öffnen“ öffnet einen Chat ohne Auftrag und bindet genau
 * den gezeigten Text; mit `recheck` bindet er neu an einen schon geöffneten Chat.
 */
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import type { ProviderTarget } from '../../../shared/sessions/provider-target'
import type { ContinuationMaterial } from '../../../shared/work-contexts/continuations'
import { api } from '../app/api'
import { canOpen, continuationTargets, loadedCount } from '../sessions/continuation'
import { useNativeContinuationStore } from '../stores/native-continuation'
import { useWorkContextSessionsStore } from '../stores/work-context-sessions'
import { useWorkContextsStore } from '../stores/work-contexts'

export interface ContinuationProps {
  /** Der Quellchat mit Anbieter und Ort. */
  source: string
  providerId: string
  cwd?: string | undefined
  /** Neu prüfen für einen schon geöffneten Chat. */
  recheck?: { session: string; contextId: string } | undefined
}
type Failure = 'unavailable' | 'open' | 'bind' | 'changed'

export function useNativeContinuation(props: ContinuationProps, close: () => void) {
  const store = useNativeContinuationStore()
  const list = useWorkContextsStore()
  const sessions = useWorkContextSessionsStore()
  const targets = shallowRef<ProviderTarget[]>([])
  const target = ref(props.providerId)
  const contextId = ref('')
  const material = shallowRef<(ContinuationMaterial & { contextId: string }) | undefined>()
  const empty = ref(false)
  const text = ref('')
  const loaded = ref(0)
  const busy = ref(false)
  const failure = ref<Failure>()
  /** Nach gescheiterter Bindung bleibt der eben geöffnete Chat das Ziel; kein zweiter wird geöffnet. */
  const opened = ref(props.recheck?.session)
  const options = computed(() => list.contexts.filter((item) => (item.state ?? 'active') === 'active'))
  const ready = computed(() =>
    canOpen({
      target: target.value,
      contextId: contextId.value,
      text: text.value,
      material: material.value,
      busy: busy.value
    })
  )

  async function read(id: string) {
    const found = await store.material(id)
    if (contextId.value !== id) return undefined
    material.value = found && { ...found, contextId: id }
    empty.value = !found
    return found
  }
  /** Der Text beginnt mit dem heutigen Grundkontext; danach gehört er dem Nutzer. */
  async function reload() {
    if (!contextId.value) return
    const found = await read(contextId.value)
    text.value = found?.text ?? ''
  }
  watch(contextId, (id) => {
    material.value = undefined
    empty.value = false
    if (id) void reload()
  })

  onMounted(async () => {
    try {
      if (!list.loaded) await list.load().catch(() => undefined)
      const own = sessions.composer(props.source)
      const linked = own.kind === 'link' ? own.link.contextId : undefined
      const preset = props.recheck?.contextId ?? linked
      contextId.value = options.value.some((item) => item.id === preset) ? (preset ?? '') : ''
      const [available, sources] = await Promise.all([
        api.providers.targets(),
        api.workContextSources.list({ session: props.source }).catch(() => undefined)
      ])
      targets.value = continuationTargets(available, props.providerId)
      if (!targets.value.some((item) => item.instanceId === target.value))
        target.value = targets.value[0]?.instanceId ?? ''
      loaded.value =
        sources && 'value' in sources
          ? loadedCount(sources.value.uses.filter((use) => use.session === props.source))
          : 0
    } catch {
      failure.value = 'unavailable'
    }
  })

  type Bound = { id: string; basis: ContinuationMaterial['basis'] }
  type Attempt = 'done' | 'open' | 'bind'

  /** Bindet neu an den schon geöffneten Chat; danach zeigt er ihn, falls er beim Öffnen entstand. */
  async function rebind(session: string, context: Bound): Promise<Attempt> {
    if (!(await store.recheck(session, props.source, text.value, context))) return 'bind'
    // Nach gescheiterter Bindung beim Öffnen: den eben geöffneten Chat jetzt zeigen.
    if (!props.recheck) await store.show(session)
    return 'done'
  }
  /** Öffnet einen neuen Chat; scheitert nur die Bindung, bleibt er das Ziel der Wiederholung. */
  async function openNew(context: Bound | undefined): Promise<Attempt> {
    const request = { source: props.source, instance: target.value, cwd: props.cwd ?? '', text: text.value, context }
    const result = await store.open(request)
    if (!('failure' in result)) return 'done'
    if (result.failure === 'open') return 'open'
    opened.value = result.session
    return 'bind'
  }
  /** Hat sich der Grundkontext seither geändert, steht die neue Grundlage bereit; der Text bleibt. */
  async function bindFailure(before: string | undefined, context: Bound | undefined): Promise<Failure> {
    const now = context && (await read(context.id))
    return now && now.basis.digest !== before ? 'changed' : 'bind'
  }

  async function submit() {
    if (!ready.value) return
    busy.value = true
    failure.value = undefined
    const found = material.value
    const context = found && contextId.value ? { id: contextId.value, basis: found.basis } : undefined
    try {
      const attempt = opened.value && context ? await rebind(opened.value, context) : await openNew(context)
      if (attempt === 'done') return close()
      failure.value = attempt === 'open' ? 'open' : await bindFailure(found?.basis.digest, context)
    } catch {
      failure.value = 'unavailable'
    } finally {
      busy.value = false
    }
  }
  return {
    targets,
    target,
    options,
    contextId,
    material,
    empty,
    text,
    loaded,
    busy,
    failure,
    ready,
    opened,
    reload,
    submit
  }
}

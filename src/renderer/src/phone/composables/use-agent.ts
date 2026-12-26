/** Ein Agent im Formular: lesen, ändern, speichern, freigeben. Der Entwurf bleibt, bis er gespeichert oder verworfen ist. */
import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import type { InboxProfileFields } from '../../../../shared/agent-inbox/profile-edit'
import type { RemoteAgent, RemoteAgentOrder } from '../../../../shared/remote/agents'
import { newDraft, savedFields, type AgentDraft } from '../agents/agent-fields'
import { changeAgent, readAgent, type AgentProblem } from '../api/agents'
import type { AgentPlace } from '../route'
import { agentKey } from './use-agents'
import { useConnection } from './use-connection'
import { useReturn } from './use-return'

type Order = RemoteAgentOrder extends infer One
  ? One extends unknown
    ? Omit<One, 'request' | 'project'>
    : never
  : never

export function useAgent(place: AgentPlace, drafts: Map<string, AgentDraft>, gone: () => void) {
  const { send } = useConnection()
  const key = agentKey(place)
  const { project, id } = place
  const loaded = shallowRef<RemoteAgent>()
  const failed = ref(false)
  const problem = ref<AgentProblem>()
  const acting = ref(false)
  const left = new AbortController()

  const draft = computed<AgentDraft | undefined>(() => {
    const kept = drafts.get(key)
    if (kept) return kept
    if (id === undefined) return newDraft()
    return loaded.value && { fields: loaded.value.fields, version: loaded.value.version, template: '' }
  })
  /** Es gibt etwas zu speichern. */
  const changed = computed(() => drafts.has(key))

  async function load(): Promise<void> {
    if (id === undefined) return
    const read = await readAgent(send, project, id, left.signal)
    if (left.signal.aborted) return
    failed.value = 'reason' in read
    if (!('reason' in read)) loaded.value = read
    else if (read.reason === 'gone') gone()
    else if (read.reason === 'invalid') problem.value = read.reason
  }
  /** Zurück auf den Stand des Rechners gilt als unverändert. */
  function edit(part: Partial<AgentDraft>): void {
    if (!draft.value) return
    const next = { ...draft.value, ...part }
    if (loaded.value && JSON.stringify(next.fields) === JSON.stringify(loaded.value.fields)) drafts.delete(key)
    else drafts.set(key, next)
  }
  const write = (fields: Partial<InboxProfileFields>): void => edit({ fields: { ...draft.value!.fields, ...fields } })
  function discard(): void {
    drafts.delete(key)
    problem.value = undefined
  }

  async function order(next: Order): ReturnType<typeof changeAgent> {
    acting.value = true
    problem.value = undefined
    const done = await changeAgent(send, { ...next, request: crypto.randomUUID(), project })
    acting.value = false
    problem.value = done.reason
    return done
  }
  /** `confirm`: Der Rechner verlangt erst ein Ja zu den Rechten; gespeichert ist noch nichts. */
  async function save(confirmed: boolean): Promise<{ id?: string | undefined; confirm?: true | undefined }> {
    if (!draft.value) return {}
    const { fields, version } = draft.value
    const own = savedFields(fields)
    const write =
      id !== undefined && version !== undefined
        ? { kind: 'edit' as const, id, version, fields: own }
        : { kind: 'new' as const, fields: own }
    const done = await order({ kind: 'save', write, confirmed })
    if (done.reason || done.confirm) return { confirm: done.confirm }
    drafts.delete(key)
    await load()
    return { id: done.id }
  }
  async function approve(): Promise<void> {
    const token = loaded.value?.review?.token
    if (id === undefined || !token) return
    await order({ kind: 'approve', id, token })
    await load()
  }

  void load()
  useReturn(() => void load())
  onScopeDispose(() => left.abort())
  return { loaded, failed, problem, acting, draft, changed, load, edit, write, discard, save, approve }
}

import { isClaudeInstance } from '../../../shared/accounts/instance'
import { computed, ref, onScopeDispose, shallowRef, watch } from 'vue'
import { is } from 'valibot'
import { inventoryName, type Inventory } from '../../../shared/sessions/native-inventory'
import type { NativeCapabilities } from '../../../shared/sessions/native-provider'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import { targets } from '../../../shared/provider-settings'
import { api } from '../app/api'
import { useNewSessionStore } from '../stores/new-session'
import type { Draft } from '../sessions/native-queue'
import { addReference, insertSkillAt } from '../sessions/native-references'
import type { EntryPath } from '../../../shared/brands'
import { useEnvironmentStore } from '../stores/environment'

export type InventoryProps = {
  snapshot: NativeSnapshot
  draft: Draft
  capabilities?: NativeCapabilities | undefined
  cwd?: string | undefined
  viewOnly?: boolean
}

export function useNativeInventory(props: InventoryProps, close: () => void) {
  const current = shallowRef<Inventory>()
  const state = ref<'ready' | 'loading' | 'failed'>('loading')
  const catalog = ref<'idle' | 'checking' | 'unavailable' | 'ready'>('idle')
  const skills = ref<string[]>([])
  let versions = new Map<string, string>()
  const problem = ref<'limit' | 'blocked'>()
  const launching = ref(false)
  const sessions = useNewSessionStore()
  const environment = useEnvironmentStore()
  let generation = 0
  const editable = computed(() => !!current.value && !props.viewOnly && props.snapshot.phase !== 'ended')
  const canCheck = computed(
    () => editable.value && props.snapshot.phase === 'free' && props.capabilities?.features.skills === 'confirmed'
  )
  const canShare = computed(() => editable.value && props.capabilities?.features.references === 'confirmed')
  function clear() {
    generation++
    current.value = undefined
    skills.value = []
    state.value = 'failed'
    catalog.value = 'idle'
    problem.value = undefined
    launching.value = false
  }
  onScopeDispose(clear)
  async function refresh() {
    clear()
    if (props.viewOnly) return
    state.value = 'loading'
    const token = generation
    const read = await api.native.inventory(props.snapshot.sessionId).catch(() => undefined)
    if (token !== generation) return
    if (read && 'value' in read && read.value.provider === props.snapshot.providerId) current.value = read.value
    state.value = current.value ? 'ready' : 'failed'
  }
  watch([() => props.snapshot.sessionId, () => props.viewOnly], refresh, { immediate: true })
  async function check() {
    if (!canCheck.value || catalog.value === 'checking') return
    catalog.value = 'checking'
    skills.value = []
    const token = generation
    const response = await api.native.skills(props.snapshot.sessionId).catch(() => undefined)
    if (token !== generation) return
    if (response && 'value' in response) {
      versions = new Map(response.versions?.map((item) => [item.id, item.version]))
      skills.value = Array.from(new Set(response.value.filter((name) => is(inventoryName, name))))
      catalog.value = 'ready'
    } else catalog.value = 'unavailable'
  }
  function instruction(entry: EntryPath) {
    const row = current.value?.records.find((item) => item.source === 'project' && item.entry === entry)
    if (!row || !canShare.value) return
    problem.value = addReference(props.draft.references, {
      kind: 'file',
      entry,
      ...(row.version ? { version: row.version } : {})
    })
      ? undefined
      : 'limit'
  }
  function addSkill(id: string) {
    if (!canCheck.value || !skills.value.includes(id)) return
    const { draft } = props
    problem.value =
      insertSkillAt(draft, id, draft.text.length, draft.text.length, versions.get(id)) === undefined
        ? 'limit'
        : undefined
  }
  async function terminal() {
    if (launching.value || !current.value || props.viewOnly) return
    const target = isClaudeInstance(current.value.provider) ? targets.background : targets.direct
    const token = generation
    launching.value = true
    const offer = await api.providers.offer({ ...target }).catch(() => undefined)
    if (token !== generation) return
    launching.value = false
    if (!offer || 'reason' in offer) {
      problem.value = 'blocked'
      return
    }
    const root = environment.environment?.path
    const path =
      props.snapshot.phase === 'active' ? props.snapshot.config.cwd : (props.cwd ?? props.snapshot.lastRun?.config.cwd)
    const worktree = path === root ? undefined : path
    close()
    sessions.openDialog({ name: '', prompt: '', worktree, target })
  }
  return {
    current,
    state,
    catalog,
    skills,
    problem,
    canCheck,
    canShare,
    launching,
    refresh,
    check,
    terminal,
    instruction,
    addSkill
  }
}

import { computed, nextTick, ref, shallowRef, type Ref } from 'vue'
import { is } from 'valibot'
import type { SessionId } from '../../../shared/brands'
import type { NativeCapabilities } from '../../../shared/sessions/native-provider'
import { attachmentName, maxContextBytes } from '../../../shared/sessions/native-context'
import { relativePath } from '../../../shared/workflow/paths'
import { useEnvironmentStore } from '../stores/environment'
import { api } from '../app/api'
import { droppedPath, isFileDrag } from '../explorer/file-drag'
import { addReference, queryAt, type Query, type Tab } from '../sessions/native-references'
import type { Draft } from '../stores/native-chat'

interface Input {
  sessionId: SessionId
  cwd: string | undefined
  activePane: boolean
  capabilities: NativeCapabilities | undefined
}
export function useNativeReferences(props: Input, draft: Draft, field: Readonly<Ref<HTMLTextAreaElement | null>>) {
  const environment = useEnvironmentStore()
  const query = ref<Query>()
  const files = shallowRef<string[]>()
  const skills = shallowRef<string[]>()
  const problem = ref<'unsupported' | 'invalid' | 'outside' | 'limit' | 'worktree'>()
  const active = ref(0)
  const matches = computed(() => {
    const value = query.value
    if (!value) return []
    const items = value.tab === 'files' ? files.value : skills.value
    return items?.filter((item) => item.toLowerCase().includes(value.filter.toLowerCase())).slice(0, 50) ?? []
  })
  const loading = computed(() => !problem.value && (query.value?.tab === 'files' ? !files.value : !skills.value))
  const pending = new Set<Tab>()
  async function load(tab: Tab) {
    const list = tab === 'files' ? files : skills
    if (list.value || pending.has(tab)) return
    pending.add(tab)
    try {
      const result = await (tab === 'files' ? api.native.files(props.sessionId) : api.native.skills(props.sessionId))
      list.value = 'value' in result ? result.value : undefined
      if ('reason' in result && query.value?.tab === tab) problem.value = 'unsupported'
    } catch {
      list.value = undefined
      if (query.value?.tab === tab) problem.value = 'unsupported'
    } finally {
      pending.delete(tab)
    }
  }
  function show(value?: Query) {
    query.value = value
    active.value = 0
    problem.value = undefined
    if (!value) return
    const key = value.tab === 'files' ? 'references' : 'skills'
    if (props.capabilities?.features[key] !== 'confirmed') {
      query.value = undefined
      problem.value = 'unsupported'
      return
    }
    void load(value.tab)
  }
  function open(tab: Tab) {
    const at = field.value?.selectionStart ?? draft.text.length
    const range = query.value
    show({ tab, filter: '', from: range?.from ?? at, to: range?.to ?? at })
    field.value?.focus()
  }
  function dismiss() {
    query.value = undefined
  }
  function moved() {
    const el = field.value
    if (el && query.value && (el.selectionStart !== query.value.to || el.selectionStart !== el.selectionEnd)) dismiss()
  }
  function update() {
    const el = field.value
    if (el) show(queryAt(el.value, el.selectionStart))
  }
  function file(path: string) {
    const entry = relativePath(path)
    if (!entry || entry !== path) {
      problem.value = 'outside'
      return false
    }
    return addReference(draft.references, { kind: 'file', entry })
  }
  function choose(index: number) {
    moved()
    const item = matches.value[index]
    const range = query.value
    if (!range || !item) return
    const added = range.tab === 'files' ? file(item) : addReference(draft.references, { kind: 'skill', id: item })
    if (!added) {
      problem.value ??= 'limit'
      return
    }
    draft.text = draft.text.slice(0, range.from) + draft.text.slice(range.to)
    show()
    void nextTick(() => {
      field.value?.focus()
      field.value?.setSelectionRange(range.from, range.from)
    })
  }
  function key(event: KeyboardEvent) {
    if (!query.value || event.isComposing) return
    if (!['Enter', 'Escape', 'ArrowDown', 'ArrowUp'].includes(event.key)) return
    event.preventDefault()
    event.stopPropagation()
    if (event.key === 'Escape') show()
    else if (event.key === 'Enter') choose(active.value)
    else {
      const count = matches.value.length || 1
      active.value = (active.value + (event.key === 'ArrowDown' ? 1 : -1) + count) % count
    }
  }
  function remove(index: number) {
    const [item] = draft.references.splice(index, 1)
    if (item?.kind === 'attachment') draft.attachments = draft.attachments.filter((entry) => entry.name !== item.name)
  }
  function attach(item: File) {
    const { attachments, references } = draft
    if (!is(attachmentName, item.name) || item.size > maxContextBytes) {
      problem.value = 'invalid'
      return
    }
    if (attachments.some((existing) => existing.name === item.name)) return
    if (attachments.length >= 8 || !addReference(references, { kind: 'attachment', name: item.name })) {
      problem.value = 'limit'
      return
    }
    attachments.push(item)
  }
  function explorerFile(data: DataTransfer) {
    if (!props.cwd || props.cwd !== environment.environment?.path) {
      problem.value = 'worktree'
      return
    }
    const path = droppedPath(data)
    if (!path || props.capabilities?.features.references !== 'confirmed') problem.value = 'unsupported'
    else if (!file(path)) problem.value ??= 'limit'
  }
  function drop(event: DragEvent) {
    const data = event.dataTransfer
    if (!data || !props.activePane) return
    show()
    if (isFileDrag(data)) return explorerFile(data)
    if (props.capabilities?.features.attachments !== 'confirmed') {
      problem.value = 'unsupported'
      return
    }
    for (const item of Array.from(data.files)) attach(item)
  }
  return { query, active, matches, loading, problem, open, update, choose, key, remove, drop, dismiss, moved }
}

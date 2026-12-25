import { computed, nextTick, ref, shallowRef, type Ref } from 'vue'
import { is } from 'valibot'
import type { SessionId } from '../../../shared/brands'
import type { NativeCapabilities } from '../../../shared/sessions/native-provider'
import { attachmentName, imageFile } from '../../../shared/sessions/native-context'
import { relativePath } from '../../../shared/workflow/paths'
import { useEnvironmentStore } from '../stores/environment'
import { api } from '../app/api'
import { isFileDrag } from '../frame/drag-data'
import {
  addReference,
  insertSkillAt,
  keepSelectedSkills,
  queryAt,
  removeReference,
  type Query,
  type Tab
} from '../sessions/native-references'
import type { Draft } from '../stores/native-chat'

/** Woher Dateien und Skills kommen, solange es noch keine Session gibt (rechte Seitenleiste). */
export interface ReferenceCatalog {
  files(): ReturnType<typeof api.native.files>
  skills(): ReturnType<typeof api.native.skills>
}
interface Input {
  busy: boolean
  sessionId: SessionId
  cwd: string | undefined
  activePane: boolean
  capabilities: NativeCapabilities | undefined
  catalog?: ReferenceCatalog | undefined
  /** Die Datei aus dem Baum dieses Fensters (`useDragStore().marks`). */
  droppedPath: (data: DataTransfer | null) => string | undefined
}
export function useNativeReferences(
  props: Input,
  draft: Draft,
  field: Readonly<Ref<HTMLTextAreaElement | null>>,
  sessions?: (range: Query) => boolean
) {
  const environment = useEnvironmentStore()
  const query = ref<Query>()
  const files = shallowRef<string[]>()
  const skills = shallowRef<string[]>()
  const unreadable = shallowRef<string[]>([])
  let versions = new Map<string, string>()
  const problem = ref<'noPath' | 'unsupported' | 'invalid' | 'outside' | 'limit' | 'worktree' | 'noImages'>()
  const images = computed(() => !!props.capabilities?.models.find((model) => model.id === draft.options?.model)?.images)
  const active = ref(0)
  const matches = computed(() => {
    const value = query.value
    if (!value) return []
    const items = value.tab === 'files' ? files.value : skills.value
    return items?.filter((item) => item.toLowerCase().includes(value.filter.toLowerCase())).slice(0, 50) ?? []
  })
  /** Skills mit unlesbarem Kopf: sichtbar, aber nicht wählbar (workflows/69). */
  const unavailable = computed(() => {
    const value = query.value
    if (value?.tab !== 'skills') return []
    return unreadable.value.filter((item) => item.toLowerCase().includes(value.filter.toLowerCase()))
  })
  const loading = computed(() => !problem.value && (query.value?.tab === 'files' ? !files.value : !skills.value))
  const pending = new Set<Tab>()
  /** Vor dem Start aus dem Ordner (rechte Seitenleiste), sonst aus der Session. */
  function fetchList(tab: Tab) {
    const source: ReferenceCatalog = props.catalog ?? {
      files: () => api.native.files(props.sessionId),
      skills: () => api.native.skills(props.sessionId)
    }
    return source[tab]()
  }
  async function load(tab: Tab) {
    const list = tab === 'files' ? files : skills
    if (list.value || pending.has(tab)) return
    pending.add(tab)
    try {
      const result = await fetchList(tab)
      if (tab === 'skills') {
        versions = new Map('versions' in result ? result.versions?.map((item) => [item.id, item.version]) : [])
        unreadable.value = ('unreadable' in result && result.unreadable) || []
      }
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
    // Nach einer Wiederanbindung kann der Anbieter einen neuen Skill-Katalog führen.
    if (tab === 'skills') skills.value = undefined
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
    if (!el) return
    draft.references = keepSelectedSkills(draft.references, el.value)
    const range = queryAt(el.value, el.selectionStart)
    if (range?.tab === 'files' && props.capabilities?.features.references !== 'confirmed' && sessions?.(range)) {
      show()
      return
    }
    show(range)
  }
  function file(path: string) {
    const entry = relativePath(path)
    if (!entry || entry !== path) {
      problem.value = 'outside'
      return false
    }
    return addReference(draft.references, { kind: 'file', entry })
  }
  function insertSkill(item: string, range: Query) {
    const at = insertSkillAt(draft, item, range.from, range.to, versions.get(item))
    if (at === undefined) problem.value = 'limit'
    else restore(at)
  }
  function restore(at: number) {
    show()
    void nextTick(() => {
      field.value?.focus({ preventScroll: true })
      field.value?.setSelectionRange(at, at)
    })
  }
  function choose(index: number) {
    moved()
    const item = matches.value[index]
    const range = query.value
    if (!range || !item) return
    if (range.tab === 'skills') return insertSkill(item, range)
    if (!file(item)) {
      problem.value ??= 'limit'
      return
    }
    draft.text = draft.text.slice(0, range.from) + draft.text.slice(range.to)
    restore(range.from)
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
    removeReference(draft, index)
  }
  function resolveCollision(replace: boolean) {
    const file = draft.collisions.shift()
    if (file && replace) draft.attachments = draft.attachments.map((item) => (item.name === file.name ? file : item))
  }
  function attach(item: File) {
    const { attachments, references } = draft
    if (!is(attachmentName, item.name)) {
      problem.value = 'invalid'
      return
    }
    if (imageFile.test(item.name) && !images.value) {
      problem.value = 'noImages'
      return
    }
    if (attachments.some((existing) => existing.name === item.name)) {
      draft.collisions.push(item)
      return
    }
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
    const path = props.droppedPath(data)
    if (!path || props.capabilities?.features.references !== 'confirmed') problem.value = 'unsupported'
    else if (!file(path)) problem.value ??= 'limit'
  }
  function drop(event: DragEvent) {
    const data = event.dataTransfer
    if (!data || !props.activePane) return
    show()
    if (isFileDrag(data)) return explorerFile(data)
    attachFiles(data.files)
  }
  function insertPaths(files: File[]) {
    const input = field.value
    if (!input) return
    const paths = files.map((file) => api.pathOfFile(file))
    const from = query.value?.from ?? input.selectionStart
    const to = query.value?.to ?? input.selectionEnd
    show()
    if (paths.some((path) => !path)) {
      problem.value = 'noPath'
      return
    }
    const before = /\S$/.test(draft.text.slice(0, from)) ? ' ' : ''
    const after = /^\S/.test(draft.text.slice(to)) ? ' ' : ''
    const text = before + paths.join('\n') + after
    if (draft.text.length + text.length - (to - from) > input.maxLength) {
      problem.value = 'limit'
      return
    }
    input.setRangeText(text, from, to, 'end')
    draft.text = input.value
    draft.references = keepSelectedSkills(draft.references, input.value)
  }
  function paste(event: ClipboardEvent) {
    const data = event.clipboardData
    if (!data) return
    const files = Array.from(data.files)
    if (!files.length)
      for (const item of Array.from(data.items)) {
        const file = item.kind === 'file' && item.getAsFile()
        if (file) files.push(file)
      }
    if (!files.length) return
    event.preventDefault()
    const paths = files.filter((file) => !is(attachmentName, file.name))
    const supported = files.filter((file) => is(attachmentName, file.name))
    if (paths.length) insertPaths(paths)
    else show()
    if (supported.length) attachFiles(supported)
  }
  function attachFiles(files: FileList | File[]) {
    if (props.busy) return
    if (props.capabilities?.features.attachments !== 'confirmed') {
      problem.value = 'unsupported'
      return
    }
    for (const item of Array.from(files)) attach(item)
  }
  return {
    query,
    active,
    matches,
    unavailable,
    loading,
    problem,
    open,
    update,
    choose,
    key,
    remove,
    drop,
    dismiss,
    moved,
    insertPaths,
    paste,
    resolveCollision,
    images
  }
}

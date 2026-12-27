import { ref, shallowRef, watch } from 'vue'
import type { LocalVersion } from '../../../shared/markdown-history'
import type { MarkdownHead } from '../../../shared/git/markdown-object'
import { api } from '../app/api'
import { useEditingStore } from '../stores/editing'

export interface ComparisonBase {
  path: string
  revision: string
  notes?: LocalVersion['notes']
  text: string
}
export interface ComparisonDocument {
  diskHash: string | null
  path: string
  text: string
  opening: ComparisonBase | undefined
}
type Choice = 'opening' | 'review' | 'handoff' | 'head' | 'named'
type Reason =
  | Extract<MarkdownHead, { reason: string }>['reason']
  | 'opening'
  | 'review'
  | 'handoff'
  | 'named'
  | 'deleted'

type Resolution = ComparisonBase | { reason: Reason } | { choices: LocalVersion[] }

export function useComparisonBase(doc: ComparisonDocument) {
  const editing = useEditingStore()
  const choice = ref<Choice>('opening')
  const named = shallowRef<LocalVersion[]>([])
  const id = ref('')
  const version = shallowRef<ComparisonBase>()
  const reason = ref<Reason>()
  const busy = ref(false)

  async function local(path: string, kind: 'review' | 'handoff' | 'named', selection: string) {
    const listed =
      kind === 'named' && selection ? { entries: named.value } : await editing.history({ action: 'list', path })
    if (!listed || 'reason' in listed) return { reason: 'unavailable' } as const
    const entries = listed.entries.filter((entry) => entry.path === path && entry.kind === kind)
    if (kind === 'named' && !selection) return { choices: entries }
    const item = kind === 'named' ? entries.find((entry) => entry.id === selection) : entries[0]
    if (!item) return { reason: kind === 'named' ? 'deleted' : kind } as const
    return openLocal(item)
  }

  async function openLocal(item: LocalVersion): Promise<Resolution> {
    const { path, kind } = item
    const opened = await editing.history({ action: 'open', path, id: item.id })
    if (!opened || 'reason' in opened)
      return { reason: opened?.reason === 'missing' ? 'deleted' : 'unavailable' } as const
    if (
      opened.text === undefined ||
      !opened.entries.some((entry) => entry.path === path && entry.id === item.id && entry.kind === kind)
    )
      return { reason: 'deleted' } as const
    return {
      path,
      revision: item.id,
      text: opened.text,
      ...(kind === 'handoff' && item.notes?.length ? { notes: item.notes } : {})
    }
  }

  async function load(kind: Choice, selection: string): Promise<Resolution> {
    if (kind === 'opening') return doc.opening ?? { reason: 'opening' as const }
    if (kind === 'head') return api.git.markdownHead(doc.path)
    return local(doc.path, kind, selection)
  }

  watch(
    choice,
    () => {
      id.value = ''
      named.value = []
    },
    { flush: 'sync' }
  )
  watch(
    [choice, id],
    async ([kind, selection], _old, cleanup) => {
      let active = true
      cleanup(() => {
        active = false
      })
      version.value = undefined
      reason.value = undefined
      busy.value = true
      const result = await load(kind, selection).catch(() => undefined)
      if (!active) return
      busy.value = false
      if (!result) reason.value = 'unavailable'
      else if ('reason' in result) reason.value = result.reason
      else if ('choices' in result) {
        named.value = result.choices
        if (!named.value.length) reason.value = 'named'
      } else if (result.path === doc.path) version.value = result
      else reason.value = 'unavailable'
    },
    { immediate: true }
  )
  return { choice, named, id, version, reason, busy }
}

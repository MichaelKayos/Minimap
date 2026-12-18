import { computed, ref, shallowRef, watch, type Ref, type InjectionKey, type ShallowRef } from 'vue'
import { api } from '../app/api'
import { isProblem, linkKey, linkResolver, type LinkResolution } from '../preview/link-resolution'
import type { MarkdownContext } from '../preview/markdown-profile'
import type { LinkMode } from '../preview/document-link'
import { useDialogsStore } from '../stores/dialogs'
import { useEditingStore } from '../stores/editing'
import { m } from './use-i18n'

type Lookup = Awaited<ReturnType<typeof api.search.markdownSuggestions>>
export const linkOverview: InjectionKey<ShallowRef<{ count: number; show(): void } | undefined>> = Symbol()
type Open = (path: string, heading: string, mode: LinkMode) => Promise<void>

async function exists(path: string) {
  const result = await api.explorer.linkTarget(path).catch(() => undefined)
  return result === undefined ? undefined : !!result
}

export function useWikiLinks(
  article: Readonly<Ref<HTMLElement | null>>,
  props: { html: string; context: MarkdownContext },
  open: Open
) {
  const targets = shallowRef(new Map<string, LinkResolution>())
  const selected = ref('')
  const failed = ref(false)
  const incomplete = ref(false)
  let mode: LinkMode = 'here'
  let revision = 0
  let pending: Promise<void> | undefined
  let cache: { source: string; until: number; index: Promise<Lookup> } | undefined

  function lookup(source: string) {
    if (cache?.source === source && cache.until > Date.now()) return cache.index
    const index = api.search.markdownSuggestions().catch(() => ({ documents: [], files: [], truncated: true }))
    cache = { source, until: Date.now() + 3000, index }
    return index
  }

  async function apply(entries: HTMLElement[], source: string, root: HTMLElement, current: number) {
    const local = entries.every((link) => link.title.startsWith('#'))
    const index = local ? { documents: [], files: [], truncated: false } : await lookup(source)
    if (!index) return
    if (current !== revision) return
    const resolve = linkResolver(source, root, index, exists)
    const resolved = new Map<string, LinkResolution>()
    for (const link of entries) {
      const key = linkKey(link)
      const result = resolved.get(key) ?? (await resolve(link))
      if (current !== revision) return
      resolved.set(key, result)
      if (result.uncertain) delete link.dataset['state']
      else link.dataset['state'] = isProblem(result) ? 'unresolved' : 'found'
      link.tabIndex = 0
      link.setAttribute('role', 'link')
    }
    incomplete.value = index.truncated
    targets.value = resolved
  }

  // Eine direkte shallowRef erzwingt die erneute Auflösung bei jedem neuen
  // Kontextobjekt. Die Linkübersicht rendert dann den gleichen Artikel in Schleife.
  watch(
    [() => article.value, () => props.context.path, () => props.context.profile, () => props.html],
    (_, _old, cleanup) => {
      const source = props.context.path
      const root = article.value
      const current = ++revision
      cleanup(() => revision++)
      targets.value = new Map()
      selected.value = ''
      pending = undefined
      if (!source || !root || props.context.profile === 'inbox' || !props.html.includes('<a ')) return
      const selector = props.context.profile === 'file' ? 'a[title]:not([href])' : 'a[data-wiki]'
      const entries = [...root.querySelectorAll<HTMLElement>(selector)]
      if (entries.length) pending = apply(entries, source, root, current)
    },
    { immediate: true, flush: 'post' }
  )

  const problems = computed(() => [...targets.value].filter(([, target]) => isProblem(target)))
  async function choose(address: string, path: string, heading?: string) {
    const how = selected.value === address ? mode : 'here'
    selected.value = ''
    await open(path, heading ?? targets.value.get(address)?.heading ?? '', how)
  }

  async function followWiki(address: string, how: LinkMode) {
    const current = revision
    await pending
    if (current !== revision) return
    const found = targets.value.get(address)
    if (!found) return
    mode = how
    failed.value = false
    if (found.matches.length === 1 && !found.alternatives) return open(found.matches[0]!, found.heading, how)
    selected.value = address
  }
  async function create(address: string) {
    const path = targets.value.get(address)?.create
    const current = revision
    if (!path || incomplete.value) return
    const text = m().files.markdown
    const confirmed = await useDialogsStore().confirm({ title: text.createTitle, body: path, action: text.create })
    if (!confirmed || current !== revision) return
    const result = await useEditingStore()
      .savePreview({ path, text: '', expectedHash: null, overwrite: false })
      .catch(() => undefined)
    if (current !== revision) return
    if (!result?.ok) {
      failed.value = true
      return
    }
    cache = undefined
    await choose(address, path)
  }
  async function resolveWiki(address: string) {
    await pending
    const resolution = targets.value.get(address)
    if (resolution?.matches.length !== 1) return undefined
    const path = resolution.matches[0]!
    return resolution.heading ? { path, target: { line: 1, heading: resolution.heading } } : { path }
  }
  return { problems, selected, failed, incomplete, followWiki, choose, create, resolveWiki }
}

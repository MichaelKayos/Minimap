import { computed, watch, type Ref } from 'vue'
import { useSettingsStore } from '../stores/settings'
import { useEnvironmentStore } from '../stores/environment'
import { applyFolds, containingSections, sectionsOf, type Section } from '../preview/markdown-sections'
import type { MarkdownBlock } from '../preview/markdown-blocks'
import type { OutlineEntry } from '../preview/document-outline'
import { MARKDOWN_FOLD_FILES } from '../../../shared/settings'

export interface SectionDocument {
  source: string | undefined
  path: string
  blocks: MarkdownBlock[] | undefined
}

export function useDocumentSections(doc: SectionDocument, entries: Ref<OutlineEntry[]>) {
  const settings = useSettingsStore()
  const env = useEnvironmentStore()
  const key = computed(() => JSON.stringify([env.environment?.path, doc.path]))
  const sections = computed(() =>
    doc.blocks && doc.source !== undefined ? sectionsOf(entries.value, doc.blocks, doc.source.length) : []
  )
  const folded = computed(() => new Set(settings.values.markdownFolds[key.value] ?? []))
  const visible = computed(() =>
    entries.value.filter((item) => !item.parents.some((i) => folded.value.has(sections.value[i]?.anchor ?? '')))
  )

  function save(next: Set<string>) {
    const rest = Object.entries(settings.values.markdownFolds).filter(([id]) => id !== key.value)
    const keys = sections.value.map((section) => section.anchor).filter((anchor) => next.has(anchor))
    if (keys.length) rest.push([key.value, keys])
    settings.set('markdownFolds', Object.fromEntries(rest.slice(-MARKDOWN_FOLD_FILES)))
  }

  function toggle(section: Section) {
    const next = new Set(folded.value)
    if (!next.delete(section.anchor)) next.add(section.anchor)
    save(next)
  }

  function foldTo(level: number) {
    save(new Set(sections.value.filter((section) => section.heading.level >= level).map((section) => section.anchor)))
  }

  function reveal(target: Element) {
    for (
      let details = target.closest('details');
      details;
      details = details.parentElement?.closest('details') ?? null
    ) {
      details.open = true
    }
    if (!folded.value.size) return
    const next = new Set(folded.value)
    for (const section of containingSections(sections.value, target)) next.delete(section.anchor)
    if (next.size !== folded.value.size) save(next)
  }

  watch([sections, folded], ([items, closed]) => applyFolds(items, closed), { flush: 'sync' })
  return { sections, folded, visible, toggle, foldTo, reveal }
}

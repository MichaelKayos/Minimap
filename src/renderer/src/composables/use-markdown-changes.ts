import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import type { createEditModel } from './use-edit-model'
import { changedTargets } from '../preview/markdown-changes'
import type { SectionDocument } from './use-document-sections'

export interface ExternalChange {
  before: string
  after: string
}

/** Nur ein sauberer Wechsel von Dateistand zu Dateistand ist extern. Ein eigener Speichervorgang
 * hat zuvor einen geänderten Entwurf. Die erste Fassung bleibt bis zur Bestätigung Vergleichsbasis. */
export function useExternalChanges(model: ReturnType<typeof createEditModel>) {
  const change = shallowRef<ExternalChange>()
  watch([model.base, model.draft], ([base, text], [previous, old]) => {
    if (!base || !previous || previous.text !== old || base.text !== text) {
      change.value = undefined
      return
    }
    if (old === text) return
    const before = change.value?.before ?? old
    change.value = before === text ? undefined : { before, after: text }
  })
  return change
}

/** Vor dem DOM-Abgleich die sichtbaren Knoten festhalten. Der erste erhaltene Knoten
 * bleibt an derselben Stelle im Feld, auch wenn davor Absätze hinzukommen. */
function keepPosition(view: HTMLElement) {
  const box = view.getBoundingClientRect()
  const candidates: { element: Element; offset: number }[] = []
  for (const element of view.querySelectorAll('article [data-source-block]')) {
    const rect = element.getBoundingClientRect()
    if (rect.height && rect.bottom > box.top) candidates.push({ element, offset: rect.top - box.top })
    if (candidates.length >= 8) break
  }
  return () => {
    const retained = candidates.find((item) => view.contains(item.element))
    if (!retained) return
    const top = retained.element.getBoundingClientRect().top - view.getBoundingClientRect().top
    view.scrollTop += top - retained.offset
  }
}

interface Reader extends SectionDocument {
  body: HTMLElement | null
  html: string | undefined
  change: ExternalChange | undefined
}
export function useChangeMarks(props: Reader, reveal: (element: Element) => void) {
  const targets = shallowRef<HTMLElement[]>([])
  const index = ref(0)
  const ids = computed(() => {
    if (!props.change || props.change.after !== props.source || !props.blocks) return []
    return changedTargets(props.change.before, props.change.after, props.blocks)
  })

  watch(
    () => props.html,
    (_html, previous, cleanup) => {
      if (!previous || !props.body || !ids.value.length) return
      const restore = keepPosition(props.body)
      let active = true
      cleanup(() => {
        active = false
      })
      void nextTick(() => {
        if (active) restore()
      })
    }
  )
  watch(
    [ids, () => props.body, () => props.html],
    ([changed, view, html], _old, cleanup) => {
      const article = html && view?.querySelector<HTMLElement>('article[data-profile="file"]')
      const marked = new Set<HTMLElement>()
      if (article)
        for (const id of changed) {
          const element = article.querySelector<HTMLElement>('[data-source-block="' + id + '"]') ?? article
          element.setAttribute('data-external-change', '')
          marked.add(element)
        }
      index.value = 0
      targets.value = [...marked]
      cleanup(() => {
        for (const element of marked) element.removeAttribute('data-external-change')
      })
    },
    { flush: 'post' }
  )

  function next() {
    const target = targets.value[index.value]
    if (!target) return
    reveal(target)
    target.scrollIntoView({ block: 'center' })
    index.value = (index.value + 1) % targets.value.length
  }
  return { count: computed(() => targets.value.length), next }
}

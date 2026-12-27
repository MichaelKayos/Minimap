import { computed, nextTick, reactive, ref, shallowRef, watch } from 'vue'
import { documentHits, headingHits, readSearchText, searchText, type DocumentHit } from '../preview/document-search'
import type { OutlineEntry } from '../preview/document-outline'
import { revealCodeMatch } from '../preview/code-block'
import { highlightMatches } from '../preview/search-highlights'

interface SearchDocument {
  body: HTMLElement | null
  entries: OutlineEntry[]
  html: string
}

function showHit(body: HTMLElement, hit: DocumentHit) {
  const { target, range } = hit
  if (!body.contains(target)) return
  const item = target.closest('td,th,.line')
  item?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  const bounds = body.getBoundingClientRect()
  const top = range.getBoundingClientRect().top
  body.scrollTop = Math.max(0, body.scrollTop + top - bounds.top - body.clientHeight * 0.4)
}

export function useDocumentFind(props: SearchDocument, reveal: (element: HTMLElement) => void) {
  const options = reactive({ query: '', word: false, caseSensitive: false, regex: false })
  const headings = ref(false)
  const opened = ref(false)
  const results = shallowRef<DocumentHit[]>([])
  const index = ref(0)
  const issue = ref<'invalid' | 'timeout'>()
  const limited = ref(false)
  const current = computed(() => results.value[index.value])
  const text = shallowRef<ReturnType<typeof readSearchText>>()
  let start = 0

  function open() {
    if (!opened.value) start = props.body?.scrollTop ?? 0
    opened.value = true
  }
  function close(restore: boolean) {
    opened.value = false
    if (restore && props.body) props.body.scrollTop = start
    props.body?.focus({ preventScroll: true })
  }

  watch(
    [opened, () => props.body, () => props.html],
    () => {
      const article = opened.value && props.body?.querySelector<HTMLElement>('article[data-profile="file"]')
      text.value = article ? readSearchText(article) : undefined
    },
    { flush: 'post' }
  )

  watch(
    [text, headings, () => ({ ...options }), () => props.entries],
    ([doc, titles, request, entries], _, cleanup) => {
      results.value = []
      index.value = 0
      issue.value = undefined
      limited.value = false
      if (!doc || !opened.value) return
      if (titles) {
        results.value = headingHits(entries, request.query)
        return
      }
      if (!request.query) return
      cleanup(
        searchText(doc.text, request, (found) => {
          if ('reason' in found) {
            issue.value = found.reason
            return
          }
          limited.value = found.limited
          results.value = documentHits(doc, found.matches)
        })
      )
    },
    { flush: 'post' }
  )

  watch(
    [current, results],
    ([hit, all], _, cleanup) => {
      if (!hit || !props.body || !opened.value) return
      cleanup(highlightMatches(all, hit))
      reveal(hit.target)
      revealCodeMatch(hit.target)
      void nextTick(() => {
        if (props.body && opened.value && current.value === hit) showHit(props.body, hit)
      })
    },
    { flush: 'post' }
  )

  function step(delta: number) {
    const count = results.value.length
    if (count) index.value = (index.value + delta + count) % count
  }

  const marks = computed(() => {
    const stride = Math.ceil(results.value.length / 200)
    return results.value.flatMap(({ position }, i) => (i === index.value || i % stride === 0 ? [{ position, i }] : []))
  })
  return { opened, open, close, step, options, headings, issue, limited, results, index, current, marks }
}

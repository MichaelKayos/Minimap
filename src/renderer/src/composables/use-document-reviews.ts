import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import type { SavedReview } from '../../../shared/review-notes'
import { api } from '../app/api'
import { useEditingStore } from '../stores/editing'
import { createReviewAnchor, type ReviewTarget } from '../preview/review-anchor'
import { reviewLocations, type ReviewLocation } from '../preview/review-location'

export function useDocumentReviews(doc: { path: string; source: string | undefined }) {
  const editing = useEditingStore()
  const focused = ref<string>()
  function focus(id: string | undefined) {
    focused.value = id
  }
  watch(
    () => doc.path,
    () => focus(undefined)
  )
  const notes = shallowRef<SavedReview[]>([])
  const locations = shallowRef(new Map<string, ReviewLocation>())
  const failed = ref(false)
  const invalid = ref(0)
  const loading = ref(false)
  const busy = ref(false)
  const conflict = ref(false)
  let request = 0
  let active = true
  onScopeDispose(() => {
    active = false
    request++
  })

  async function refresh() {
    const current = ++request
    if (doc.source === undefined) {
      loading.value = false
      notes.value = []
      return
    }
    loading.value = true
    const result = await api.preview.reviewNotes(doc.path).catch(() => undefined)
    if (current !== request) return
    loading.value = false
    if (!result || 'reason' in result) {
      failed.value = true
      return
    }
    failed.value = false
    invalid.value = result.invalid
    notes.value = result.notes.filter((entry) => entry.note.path === doc.path)
  }
  watch([() => doc.path, () => doc.source !== undefined, () => editing.reviewRevision], () => void refresh(), {
    immediate: true
  })

  // Für alle Rückmeldungen nur einmal pro Fassung den Text aufbereiten. Ändert sich nur eine Notiz (etwa ihr
  // Status), bleiben die Orte bis zur neuen Aufbereitung stehen: Sonst verschwindet „Zu Zeile“ kurz, und die
  // Knöpfe daneben rutschen unter dem Zeiger weg (testarchitektur/67).
  watch([notes, () => doc.source], ([items, source], [previous, before], cleanup) => {
    const empty = !items.length || source === undefined
    locations.value = empty || source !== before ? new Map<string, ReviewLocation>() : kept(items, previous ?? [])
    if (empty) return
    let stale = false
    const locate = async (): Promise<void> => {
      const index = await reviewLocations(source).catch(() => undefined)
      if (stale) return
      if (!index) {
        failed.value = true
        return
      }
      locations.value = new Map(items.map((item) => [item.note.id, index.find(item.note.anchor)]))
    }
    const timer = setTimeout(() => void locate(), 100)
    cleanup(() => {
      stale = true
      clearTimeout(timer)
    })
  })

  /** Nur Orte, deren Notiz noch an derselben Stelle hängt; eine neu verankerte Notiz wartet auf die Aufbereitung. */
  function kept(items: SavedReview[], previous: SavedReview[]) {
    const anchors = new Map(previous.map(({ note }) => [note.id, JSON.stringify(note.anchor)]))
    const same = new Set(
      items.filter(({ note }) => anchors.get(note.id) === JSON.stringify(note.anchor)).map(({ note }) => note.id)
    )
    return new Map([...locations.value].filter(([id]) => same.has(id)))
  }

  const unresolved = computed(() =>
    notes.value.flatMap(({ note, version }) => {
      const location = locations.value.get(note.id)
      if (!location || location.kind === 'document' || 'target' in location) return []
      return [{ note, version, kind: location.kind, candidates: 'candidates' in location ? location.candidates : [] }]
    })
  )

  async function assign(id: string, version: string, target: ReviewTarget) {
    const source = doc.source
    if (source === undefined || busy.value || source.slice(target.start, target.end) !== target.quote) return
    const current = () =>
      active && doc.source === source && notes.value.some((item) => item.note.id === id && item.version === version)
    busy.value = true
    conflict.value = false
    try {
      const anchor = await createReviewAnchor(source, target)
      if (!current()) return
      const result = await editing.saveReviewNote({ action: 'reanchor', path: doc.path, id, version, anchor }, current)
      if ('reason' in result && result.reason !== 'cancelled') conflict.value = true
    } catch {
      conflict.value = true
    } finally {
      busy.value = false
    }
  }

  return {
    path: computed(() => doc.path),
    source: computed(() => doc.source),
    focused,
    focus,
    notes,
    locations,
    refresh,
    failed,
    invalid,
    unresolved,
    assign,
    busy,
    conflict,
    loading
  }
}

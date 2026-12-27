import { computed, ref, watch } from 'vue'
import type { ReviewNote } from '../../../shared/review-notes'
import type { useDocumentReviews } from './use-document-reviews'

type Reviews = Pick<ReturnType<typeof useDocumentReviews>, 'notes' | 'failed' | 'busy' | 'loading'>
type Item = Reviews['notes']['value'][number]

/** Nur die aktuell sichtbaren, offenen Rückmeldungen derselben Fassung dürfen in den Auftrag. */
export function useReviewFilter(reviews: Reviews) {
  const kind = ref<ReviewNote['kind'] | 'all'>('all')
  const status = ref<ReviewNote['status'] | 'all'>('all')
  const chosen = ref(new Map<string, string>())
  const visible = computed(() =>
    reviews.failed.value
      ? []
      : reviews.notes.value.filter(
          ({ note }) =>
            (kind.value === 'all' || note.kind === kind.value) &&
            (status.value === 'all' || note.status === status.value)
        )
  )
  const eligible = computed(() => visible.value.filter(({ note }) => note.status === 'open'))
  const checked = (item: Item) => chosen.value.get(item.note.id) === item.version
  const blocked = computed(() => reviews.busy.value || reviews.loading.value)
  const selected = computed(() => (blocked.value ? [] : eligible.value.filter(checked)))
  const complete = computed(() => selected.value.length > 0 && selected.value.length === eligible.value.length)

  // Ein späteres Aufheben des Filters darf die verborgene Wahl nicht zurückholen.
  watch(
    eligible,
    (rows) => {
      chosen.value = new Map(rows.filter(checked).map((item) => [item.note.id, item.version]))
    },
    { flush: 'sync' }
  )

  function toggle(item: Item) {
    if (blocked.value || !eligible.value.includes(item)) return
    if (checked(item)) chosen.value.delete(item.note.id)
    else chosen.value.set(item.note.id, item.version)
  }

  function toggleAll() {
    if (blocked.value) return
    chosen.value = complete.value ? new Map() : new Map(eligible.value.map((item) => [item.note.id, item.version]))
  }
  return { kind, status, visible, eligible, selected, complete, checked, toggle, toggleAll, blocked }
}

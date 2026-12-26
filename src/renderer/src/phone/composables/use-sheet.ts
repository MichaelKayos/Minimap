/** Welches Eingabefeld für eine neue Session gerade dasteht und was von einem Start dort zu sehen ist. */
import { computed, type Ref } from 'vue'
import type { RemoteRow } from '../../../../shared/remote'
import type { useNewSession } from './use-new-session'
import type { useOpened } from './use-opened'

interface Sheet {
  opened: Pick<ReturnType<typeof useOpened>, 'writing' | 'detail'>
  rows: Readonly<Ref<RemoteRow[] | undefined>>
  /** Das Projekt, das die Listen zeigen; leer: alle. */
  filter: Readonly<Ref<string>>
  start: Pick<ReturnType<typeof useNewSession>, 'form' | 'starting' | 'problem' | 'drafts'>
}

export function useSheet({ rows, opened, filter, start }: Sheet) {
  /** Womit „Neue Session“ beginnt: dem gewählten Projekt, sonst dem des jüngsten Chats. */
  const named = computed(() => {
    if (filter.value) return filter.value
    const chats = (rows.value ?? []).filter(({ projectId }) => projectId !== undefined)
    return chats.toSorted((a, b) => (a.quietMs ?? 0) - (b.quietMs ?? 0))[0]?.project
  })
  const own = computed(() => opened.writing.value === start.form.value)
  /** Der Grund steht im Formular, zu dem er gehört, sonst über der Liste. */
  const problemHere = computed(() => (own.value ? start.problem.value : undefined))
  const startingHere = computed(() => own.value && start.starting.value)
  /** Der nicht abgeschickte Auftrag eines Formulars. */
  const written = (id: string): string => start.drafts.get(id) ?? ''
  /** Das Eingabefeld unter jeder Liste; mit der der Sessions steht auch das Projekt fest, mit dem es beginnt. */
  const composing = computed(() => !!rows.value && !opened.detail.value)
  return { composing, named, problemHere, startingHere, written }
}

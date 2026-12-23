/**
 * Gemeinsames der Formulare des C4-Editors (agent-driven-interactions/51): die Wörter des Editors und der Sichten,
 * und die Wahl eines Eintrags mit seinem Entwurf. Ändert sich der gewählte Eintrag, folgt der Entwurf; ein neu
 * angelegter Eintrag bleibt danach gewählt.
 */
import { computed, ref, watch, type Ref } from 'vue'
import { useMessages } from './use-i18n'

export function useC4Words() {
  const messages = useMessages()
  return {
    t: computed(() => messages.value.interactions.c4Editor),
    words: computed(() => messages.value.interactions.architecture)
  }
}

export function useC4Pick<T extends { id: string }, D extends { id: string }>(
  rows: () => readonly T[],
  initial: string,
  draftOf: (row?: T) => D
) {
  const picked = ref(initial)
  const existing = computed(() => rows().find((row) => row.id === picked.value))
  const draft = ref(draftOf(existing.value)) as Ref<D>
  watch(existing, (row) => {
    draft.value = draftOf(row)
  })
  watch(rows, (list) => {
    const id = draft.value.id.trim()
    if (!existing.value && list.some((row) => row.id === id)) picked.value = id
  })
  return { picked, existing, draft }
}

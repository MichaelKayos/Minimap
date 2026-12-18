import { computed, ref } from 'vue'
import type { ComputedRef } from 'vue'
import type { startCards } from '../start/start-page'
import { sessionStatusWord } from '../sessions/status'
import { useMessages } from './use-i18n'
import { useComposerDraftsStore } from '../stores/composer-drafts'
import { createBusy } from './use-busy'

/** Der leere Schlüssel reserviert die Ordnerwahl im Systemdialog. Die Liste darf sich während der Eingabe ändern. */
export function useStartDraft(cards: ComputedRef<ReturnType<typeof startCards>>, blocked: () => boolean) {
  const t = useMessages()
  const selected = ref('')
  const project = computed(() => cards.value?.find((entry) => entry.environment.path === selected.value)?.environment)
  const missing = computed(() => !!selected.value && (!project.value || project.value.missing === true))
  const problem = ref<'draftBusy' | 'draftFailed'>()
  const drafts = useComposerDraftsStore()
  const { busy, run } = createBusy(blocked)
  const destination = computed({
    get: () => selected.value,
    set: (path: string) => {
      selected.value = path
      problem.value = undefined
    }
  })
  // Auch bei entfernter Karte bleibt der Entwurf unter seinem bisherigen Schlüssel.
  const target = computed(
    () => project.value ?? (selected.value ? { name: selected.value, path: selected.value } : undefined)
  )
  function optionLabel({ environment, overview }: NonNullable<typeof cards.value>[number]) {
    const status = environment.missing ? t.value.start.missing : overview?.status && sessionStatusWord(overview.status)
    return [environment.name, environment.path, status].filter(Boolean).join(' · ')
  }
  const destinations = computed(() => {
    const options = (cards.value ?? []).map((card) => ({
      path: card.environment.path,
      label: optionLabel(card),
      missing: !!card.environment.missing
    }))
    if (destination.value && !project.value)
      options.unshift({
        path: destination.value,
        label: destination.value + ' · ' + t.value.start.missing,
        missing: true
      })
    return options
  })
  function transfer(text: string) {
    return run(async () => {
      problem.value = undefined
      if (missing.value) {
        problem.value = 'draftFailed'
        return
      }
      const result = await drafts.send(selected.value, text)
      if (result === 'busy') problem.value = 'draftBusy'
      if (result === 'unavailable') problem.value = 'draftFailed'
    })
  }
  return { destination, destinations, target, problem, busy, transfer }
}

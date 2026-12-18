import { computed, ref } from 'vue'
import type { RecentEnvironment } from '../../../shared/environment'
import { api } from '../app/api'
import { useComposerDraftsStore } from '../stores/composer-drafts'
import { createBusy } from './use-busy'

/** Der leere Schlüssel reserviert die Ordnerwahl im Systemdialog. Die Liste darf sich während der Eingabe ändern. */
export function useStartDraft(recent: () => RecentEnvironment[] | undefined, blocked: () => boolean) {
  const selected = ref('')
  const project = computed(() => recent()?.find((entry) => entry.path === selected.value))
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
  function transfer(text: string) {
    return run(async () => {
      problem.value = undefined
      if (missing.value) {
        problem.value = 'draftFailed'
        return
      }
      const path = selected.value
      const result = await api.environments
        .transferDraft({ path: path || null, text, ...(drafts.hasOther(path) && { keepOpen: true as const }) })
        .catch(() => 'unavailable' as const)
      if (result === 'accepted') drafts.clear(path, text)
      else if (result !== 'cancelled') problem.value = result === 'busy' ? 'draftBusy' : 'draftFailed'
    })
  }
  return { destination, project, target, problem, busy, transfer }
}

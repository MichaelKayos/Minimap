import { computed, ref } from 'vue'
import type { RecentEnvironment } from '../../../shared/environment'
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
      const result = await drafts.send(selected.value, text)
      if (result === 'busy') problem.value = 'draftBusy'
      if (result === 'unavailable') problem.value = 'draftFailed'
    })
  }
  return { destination, project, target, problem, busy, transfer }
}

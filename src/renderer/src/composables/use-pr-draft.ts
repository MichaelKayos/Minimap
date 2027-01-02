import { computed, watch } from 'vue'
import { usePrDraftsStore } from '../stores/pr-drafts'
import { useProviderSettingsStore } from '../stores/provider-settings'
import { draftTarget } from '../sessions/sidebar-chat'

/** Je Schreibziel ein Entwurf, auch beim Wechsel des PRs im selben Composer. */
export function usePrDraft(key: () => string) {
  const drafts = usePrDraftsStore()
  const providers = useProviderSettingsStore()
  const draft = computed(() =>
    drafts.get(key(), draftTarget(providers.preferred, providers.current?.disabled ?? []).instanceId)
  )
  watch(draft, (current) => void drafts.restorePrompt(current).catch(() => undefined), { immediate: true })
  watch(
    () => draft.value.prompt,
    () => drafts.autosave(draft.value)
  )
  return draft
}

/** Bei unklarem Versand darf derselbe Text auch nach Zurücktippen nicht erneut hinaus. */
export function usePrDispatch(draft: ReturnType<typeof usePrDraft>) {
  const blocked = computed(() => draft.value.unclearPrompt?.trim() === draft.value.prompt.trim())
  const error = computed(() => {
    if (blocked.value) return 'dispatchUnclear' as const
    return draft.value.error === 'dispatchUnclear' ? undefined : draft.value.error
  })
  return { blocked, error }
}

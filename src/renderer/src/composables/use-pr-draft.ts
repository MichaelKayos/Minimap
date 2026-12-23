import { computed } from 'vue'
import { usePrDraftsStore } from '../stores/pr-drafts'
import { useProviderSettingsStore } from '../stores/provider-settings'
import { draftTarget } from '../sessions/sidebar-chat'

/** Je Schreibziel ein Entwurf, auch beim Wechsel des PRs im selben Composer. */
export function usePrDraft(key: () => string) {
  const drafts = usePrDraftsStore()
  const providers = useProviderSettingsStore()
  return computed(() =>
    drafts.get(key(), draftTarget(providers.preferred, providers.current?.disabled ?? []).instanceId)
  )
}

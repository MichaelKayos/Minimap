/** Die Boards des gewählten Speicherbereichs, gleichnamige mit ihrem Ordner; bis die Bibliothek geladen ist, keine. */
import { computed } from 'vue'
import { useEnvironmentStore } from '../stores/environment'
import { useWhiteboardLibraryStore } from '../stores/whiteboard-library'
import { useWhiteboardScopeStore } from '../stores/whiteboard-scope'
import { withFolders } from '../whiteboards/namesakes'
import { useMessages } from './use-i18n'

export function useLibraryBoards() {
  const t = useMessages()
  const scope = useWhiteboardScopeStore()
  const library = useWhiteboardLibraryStore()
  const environments = useEnvironmentStore()

  const current = computed(() => (library.library?.scope === scope.scope ? library.library : undefined))
  const root = computed(() =>
    scope.scope === 'personal' ? t.value.whiteboards.scope.personal : (environments.environment?.name ?? '')
  )
  const boards = computed(() => withFolders(current.value?.boards ?? [], root.value))
  return { current, boards }
}

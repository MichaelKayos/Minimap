import { referenceKey, referenceLabel, type InboxReference } from '../agent-inbox/threads'
import { useWorkflowNavigationStore } from '../stores/workflow-navigation'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useOpenFile } from './use-open-file'

export function useInboxReferences() {
  const workflow = useWorkflowStateStore()
  const navigation = useWorkflowNavigationStore()
  const openFile = useOpenFile()
  const featureAt = (path: string) => workflow.features.find((feature) => feature.path === path)

  function label(reference: InboxReference): string {
    if (reference.kind === 'feature') return featureAt(reference.path)?.title ?? referenceLabel(reference)
    return referenceLabel(reference)
  }

  function searchLabel(reference: InboxReference): string {
    const title =
      reference.kind === 'ticket' ? workflow.tickets.find(({ path }) => path === reference.path)?.title : undefined
    return [label(reference), title, referenceKey(reference)].join(' ')
  }

  function openFeature(path: string): void {
    const feature = featureAt(path)
    if (feature) navigation.showBoard(feature.id)
  }

  function open(reference: InboxReference): void {
    switch (reference.kind) {
      case 'epic':
        return navigation.showEpic(reference.id)
      case 'ticket':
        return navigation.openTicket(reference.path)
      case 'feature':
        return openFeature(reference.path)
    }
    void openFile(reference.path)
  }

  return { label, searchLabel, open }
}

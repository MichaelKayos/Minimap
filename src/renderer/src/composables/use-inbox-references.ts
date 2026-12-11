import { referenceKey, referenceLabel, type InboxReference } from '../agent-inbox/threads'
import { useWorkflowNavigationStore } from '../stores/workflow-navigation'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useOpenFile } from './use-open-file'

export function useInboxReferences() {
  const workflow = useWorkflowStateStore()
  const navigation = useWorkflowNavigationStore()
  const openFile = useOpenFile()

  function label(reference: InboxReference): string {
    if (reference.kind === 'feature')
      return workflow.features.find(({ path }) => path === reference.path)?.title ?? referenceLabel(reference)
    return referenceLabel(reference)
  }

  function searchLabel(reference: InboxReference): string {
    const title =
      reference.kind === 'ticket' ? workflow.tickets.find(({ path }) => path === reference.path)?.title : undefined
    return [label(reference), title, referenceKey(reference)].join(' ')
  }

  function open(reference: InboxReference): void {
    if (reference.kind === 'epic') navigation.showEpic(reference.id)
    else if (reference.kind === 'ticket') navigation.openTicket(reference.path)
    else if (reference.kind === 'feature') {
      const feature = workflow.features.find(({ path }) => path === reference.path)
      if (feature) navigation.showBoard(feature.id)
    } else {
      void openFile(reference.path)
    }
  }

  return { label, searchLabel, open }
}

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

  const openPath = {
    ticket: navigation.openTicket,
    feature: openFeature,
    artifact: (path: string) => void openFile(path)
  }

  function open(reference: InboxReference): void {
    if (reference.kind === 'epic') return navigation.showEpic(reference.id)
    openPath[reference.kind](reference.path)
  }

  return { label, searchLabel, open }
}

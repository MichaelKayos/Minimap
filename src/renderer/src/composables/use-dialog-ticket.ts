import { computed, ref, type Ref } from 'vue'
import { blocksDirect, showsLinkField, ticketDefaults, type DialogPreset } from '../sessions/dialog-preset'
import type { NewSessionInput } from '../sessions/new-session-form'
import { NO_WORKTREE } from '../sessions/worktree-choice'
import { usePersonalTargetStore } from '../stores/personal-target'
import { useWorkflowStateStore } from '../stores/workflow-state'

/** Das Ticket im Dialog „Neue Session“: Verschieben, Verknüpfen und ob es den direkten Start in einer Shell sperrt. */
export function useDialogTicket(
  preset: DialogPreset | undefined,
  input: NewSessionInput,
  direct: Ref<boolean>,
  worktreeChoice: Ref<string>
) {
  const { ticket, ...defaults } = ticketDefaults(preset)
  const moveTicket = ref(defaults.moveTicket)
  const link = ref(defaults.link)
  const linkField = computed(() => showsLinkField(ticket, useWorkflowStateStore().features))
  const personal = usePersonalTargetStore()
  const directFolder = computed(() => (direct.value && !input.folder ? personal.preferred : undefined))
  const directLink = computed(() =>
    blocksDirect(ticket, worktreeChoice.value === personal.preferred ? NO_WORKTREE : worktreeChoice.value, link.value)
  )
  return { ticket, moveTicket, link, linkField, directFolder, directLink }
}

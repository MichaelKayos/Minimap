/**
 * Der Worktree im Dialog „Neue Session“ (worktree-management/04): Vorausgewählt
 * ist, was der Schalter am Einstieg zeigt (worktree-management/05): der
 * Worktree des Tickets, sonst des Features, sonst nach der Voreinstellung ein
 * neuer oder keiner. Was zur Wahl steht, sagt der Hauptprozess; die vorhandenen
 * Worktrees kennt das Fenster schon.
 */
import { computed, onMounted, ref, shallowRef, watch, type Ref } from 'vue'
import type { WorktreeForm, WorktreeRequest } from '../../../shared/new-session'
import { placeWorktreeParagraph, type ParagraphState } from '../../../shared/git/worktree-agent'
import { reportError } from '../errors/report-error'
import { api } from '../app/api'
import { isFeatureLink, presetSubject, type DialogPreset } from '../sessions/dialog-preset'
import { NO_WORKTREE, worktreeNote, worktreeRequest, type WorktreeChoice } from '../sessions/worktree-choice'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useWorktreesStore } from '../stores/worktrees'
import { currentLanguage } from './use-i18n'

export function useNewSessionWorktree(
  preset: DialogPreset | undefined,
  input: { prompt: string },
  native: Readonly<Ref<boolean>>
): {
  worktreeChoice: Ref<WorktreeChoice>
  worktreeBase: Ref<string>
  worktreeInfo: Ref<WorktreeForm | undefined>
  requestedWorktree: () => WorktreeRequest | undefined
} {
  const subject = presetSubject(preset)
  const worktrees = useWorktreesStore()
  const board = useWorkflowStateStore()
  // Ein Start, der nur mit einem Ticket verknüpft (`link`, etwa nach „Neues Feature“), bleibt im Ordner: Das neue
  // Feature ist noch nicht committet. Aus der Ansicht eines Worktrees ist er gewählt.
  const onlyLinksTicket = !!preset?.link && !isFeatureLink(preset.link)
  const worktreeChoice = ref<WorktreeChoice>(
    preset?.worktree ??
      (onlyLinksTicket ? NO_WORKTREE : worktrees.choiceFor(subject, board.config?.worktreeDefault ?? false))
  )
  const worktreeBase = ref('')
  const worktreeInfo = ref<WorktreeForm>()
  /**
   * Der Absatz für den Agenten (worktree-management/07) steht sichtbar am Ende
   * der ersten Nachricht und lässt sich dort bearbeiten. Wechselt der Worktree,
   * tauscht der Dialog ihn aus, solange der Nutzer ihn nicht geändert hat.
   */
  const paragraph = shallowRef<ParagraphState>({ kind: 'none' })
  const note = computed(() =>
    native.value
      ? undefined
      : worktreeNote(
          worktreeChoice.value,
          worktreeInfo.value,
          worktreeBase.value,
          worktrees.worktrees,
          preset?.ticket?.path,
          currentLanguage()
        )
  )
  watch(note, (next) => {
    const placed = placeWorktreeParagraph(input.prompt, paragraph.value, next)
    input.prompt = placed.text
    paragraph.value = placed.state
  })

  // Was zur Wahl steht, mit dem Dialog gelesen.
  onMounted(() => {
    api.newSession
      .worktreeForm(subject)
      .then((form) => {
        worktreeInfo.value = form
        worktreeBase.value = form.base ?? ''
      })
      .catch((error: unknown) => reportError('Worktrees für den Dialog lesen', error))
  })

  const requestedWorktree = (): WorktreeRequest | undefined =>
    worktreeRequest(worktreeChoice.value, worktreeInfo.value, worktreeBase.value, subject)

  return { worktreeChoice, worktreeBase, worktreeInfo, requestedWorktree }
}

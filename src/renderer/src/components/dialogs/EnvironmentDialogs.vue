<script setup lang="ts">
/**
 * Die modalen Dialoge über dem Hauptbereich (EnvironmentView.vue): Vorlage für
 * eine Session mit Datei, Vorlage zum Zusammenführen eines Worktrees, „Neue Session“, Umbenennen, Rückfrage beim Beenden,
 * Fragen beim Bearbeiten, die Dateisuche und die Rückfragen beim Aufräumen
 * eines Worktrees (worktree-management/11). Jeder ist ein `<dialog>` in der
 * obersten Ebene; darum stehen sie ohne Hülle nebeneinander.
 */
import { computed, defineAsyncComponent } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useEditingStore } from '../../stores/editing'
import { useSessionsStore } from '../../stores/sessions'
import { useDialogsStore } from '../../stores/dialogs'
import { useNewSessionStore } from '../../stores/new-session'
import { useWorktreesStore } from '../../stores/worktrees'
import { useWorkflowStore, type TemplateChoice } from '../../stores/workflow'
import { fileSessionContext } from '../../shell/workspace-view'
import AskDialog from './AskDialog.vue'
import NewSessionDialog from './NewSessionDialog.vue'
import RenameDialog from './RenameDialog.vue'
import StopQuestionDialog from './StopQuestionDialog.vue'
import TemplatePicker from '../workflow/TemplatePicker.vue'
import WorktreeBusyDialog from './WorktreeBusyDialog.vue'
import type { NewSessionRequest } from '../../../../shared/new-session'
import { presetSubject, type TicketLink } from '../../shell/dialog-preset'
import WorktreeMergePicker from '../sessions/WorktreeMergePicker.vue'

// Die Dateisuche erst beim ersten Öffnen laden: Sie gehört nicht zum ersten Bild (Budget des Einstiegs).
const FileSearch = defineAsyncComponent(() => import('../explorer/FileSearch.vue'))
// Ebenso die Rückfragen beim Aufräumen eines Worktrees: selten und nie im ersten Bild.
const WorktreeCleanUpDialog = defineAsyncComponent(() => import('./WorktreeCleanUpDialog.vue'))
const WorktreeRemoveEntriesDialog = defineAsyncComponent(() => import('./WorktreeRemoveEntriesDialog.vue'))

const emit = defineEmits<{ openFound: [path: string] }>()

const store = useSessionsStore()
const dialogs = useDialogsStore()
const newSessions = useNewSessionStore()
const workflow = useWorkflowStore()
const worktrees = useWorktreesStore()
const edits = useEditingStore()
const t = useMessages()

const sessions = computed(() => store.sessions ?? [])

/**
 * „Neue Session mit Datei…“ im Explorer (session-templates/08): Die Datei steht
 * als Erwähnung im Prompt, an der Stelle von `{{datei}}` oder am Anfang. Bei
 * mehreren markierten Dateien stehen alle dort, durch Leerzeichen getrennt (10).
 * Der Satz unter dem Titel der Auswahl kommt aus `fileSessionContext`.
 */
function continueWithFile(choice: TemplateChoice): void {
  const file = dialogs.fileSession?.mention
  dialogs.closeFileSession()
  newSessions.openDialog({ name: '', prompt: workflow.promptOf(choice, { kind: 'session', file }) })
}

/**
 * „Starten“ im Dialog: Läuft im gewählten Worktree schon eine Session, fragt
 * erst die Rückfrage (worktree-management/05, Q12).
 */
function startFromDialog(request: NewSessionRequest, ticket?: TicketLink): void {
  const subject = presetSubject(dialogs.dialogPreset)
  dialogs.closeDialog()
  void worktrees.start(request, ticket, subject, 'shown')
}
</script>

<template>
  <TemplatePicker
    v-if="dialogs.fileSession"
    entry="session"
    none
    :subject="{ kind: 'session', file: dialogs.fileSession.mention }"
    :files="dialogs.fileSession.paths.length"
    :title="t.workflow.templates.picker.sessionTitle"
    :context="fileSessionContext(dialogs.fileSession.paths)"
    :start-label="t.workflow.templates.picker.continue"
    @close="dialogs.closeFileSession"
    @start="continueWithFile"
  />
  <WorktreeMergePicker v-if="worktrees.merging !== undefined" :key="worktrees.merging" :path="worktrees.merging" />
  <NewSessionDialog
    v-if="dialogs.dialogOpen"
    :preset="dialogs.dialogPreset"
    @cancel="dialogs.closeDialog"
    @start="startFromDialog"
  />
  <WorktreeBusyDialog v-if="worktrees.busyQuestion" :question="worktrees.busyQuestion" />
  <RenameDialog
    v-if="dialogs.renameId"
    :key="dialogs.renameId"
    :session-id="dialogs.renameId"
    :sessions="sessions"
    @close="dialogs.closeRename"
  />
  <StopQuestionDialog
    v-if="dialogs.stopQuestion"
    :key="dialogs.stopQuestion.requestId"
    :question="dialogs.stopQuestion"
    @answer="dialogs.answerStop"
  />
  <AskDialog v-if="edits.asking" :key="edits.asking.id" :ask="edits.asking" />
  <WorktreeCleanUpDialog
    v-if="worktrees.cleaning"
    :key="worktrees.cleaning"
    :path="worktrees.cleaning"
    @close="worktrees.closeCleanUp"
  />
  <WorktreeRemoveEntriesDialog v-if="worktrees.removingEntries" @close="worktrees.closeRemoveEntries" />
  <FileSearch v-if="dialogs.searchOpen" @close="dialogs.closeSearch" @open="(path) => emit('openFound', path)" />
</template>

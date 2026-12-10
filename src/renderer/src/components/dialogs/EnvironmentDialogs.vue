<script setup lang="ts">
/**
 * Die modalen Dialoge über dem Hauptbereich (EnvironmentView.vue): Vorlage für
 * eine Session mit Datei, „Neue Session“, Umbenennen, Rückfrage beim Beenden,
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
import { useWorkflowStore, type TemplateChoice } from '../../stores/workflow'
import { useWorktreesStore } from '../../stores/worktrees'
import { fileSessionContext } from '../../shell/workspace-view'
import AskDialog from './AskDialog.vue'
import NewSessionDialog from './NewSessionDialog.vue'
import RenameDialog from './RenameDialog.vue'
import StopQuestionDialog from './StopQuestionDialog.vue'
import TemplatePicker from '../workflow/TemplatePicker.vue'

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
const edits = useEditingStore()
const worktrees = useWorktreesStore()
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
  <NewSessionDialog
    v-if="dialogs.dialogOpen"
    :preset="dialogs.dialogPreset"
    @cancel="dialogs.closeDialog"
    @start="newSessions.submitDialog"
  />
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

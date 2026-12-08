<script setup lang="ts">
/**
 * Die modalen Dialoge über dem Hauptbereich (EnvironmentView.vue): Vorlage für
 * eine Session mit Datei, „Neue Session“, Umbenennen, Rückfrage beim Beenden,
 * Fragen beim Bearbeiten und die Dateisuche. Jeder ist ein `<dialog>` in der
 * obersten Ebene; darum stehen sie ohne Hülle nebeneinander.
 */
import { computed } from 'vue'
import { useMessages } from '../i18n'
import { useEditingStore } from '../stores/editing'
import { useSessionsStore } from '../stores/sessions'
import { useTerminalsStore } from '../stores/terminals'
import { useWorkflowStore, type TemplateChoice } from '../stores/workflow'
import AskDialog from './AskDialog.vue'
import FileSearch from './FileSearch.vue'
import NewSessionDialog from './NewSessionDialog.vue'
import RenameDialog from './RenameDialog.vue'
import StopQuestionDialog from './StopQuestionDialog.vue'
import TemplatePicker from './workflow/TemplatePicker.vue'

const emit = defineEmits<{ openFound: [path: string] }>()

const store = useSessionsStore()
const terminals = useTerminalsStore()
const workflow = useWorkflowStore()
const edits = useEditingStore()
const t = useMessages()

const sessions = computed(() => store.sessions ?? [])

/**
 * „Neue Session mit Datei…“ im Explorer (session-templates/08): Die Datei steht
 * als Erwähnung im Prompt, an der Stelle von `{{datei}}` oder am Anfang. Bei
 * mehreren markierten Dateien stehen alle dort, durch Leerzeichen getrennt (10).
 */
/** Der Satz unter dem Titel der Auswahl: die Datei, oder wie viele es sind. */
function fileSessionContext(paths: string[]): string {
  const words = t.value.workflow.templates.picker
  return paths.length === 1 ? words.forFile(paths[0]!) : words.forFiles(paths.length)
}

function continueWithFile(choice: TemplateChoice): void {
  const file = terminals.fileSession?.mention
  terminals.closeFileSession()
  terminals.openDialog({ name: '', prompt: workflow.promptOf(choice, { kind: 'session', file }) })
}
</script>

<template>
  <TemplatePicker
    v-if="terminals.fileSession"
    entry="session"
    none
    :subject="{ kind: 'session', file: terminals.fileSession.mention }"
    :files="terminals.fileSession.paths.length"
    :title="t.workflow.templates.picker.sessionTitle"
    :context="fileSessionContext(terminals.fileSession.paths)"
    :start-label="t.workflow.templates.picker.continue"
    @close="terminals.closeFileSession"
    @start="continueWithFile"
  />
  <NewSessionDialog
    v-if="terminals.dialogOpen"
    :preset="terminals.dialogPreset"
    @cancel="terminals.closeDialog"
    @start="terminals.submitDialog"
  />
  <RenameDialog
    v-if="terminals.renameId"
    :key="terminals.renameId"
    :session-id="terminals.renameId"
    :sessions="sessions"
    @close="terminals.closeRename"
  />
  <StopQuestionDialog
    v-if="terminals.stopQuestion"
    :key="terminals.stopQuestion.requestId"
    :question="terminals.stopQuestion"
    @answer="terminals.answerStop"
  />
  <AskDialog v-if="edits.asking" :key="edits.asking.id" :ask="edits.asking" />
  <FileSearch
    v-if="terminals.searchOpen"
    @close="terminals.closeSearch"
    @open="(path) => emit('openFound', path)"
  />
</template>

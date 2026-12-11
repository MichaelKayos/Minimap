<script setup lang="ts">
/**
 * Die modalen Dialoge über dem Hauptbereich (EnvironmentView.vue): der offene
 * aus `dialogs.open` (Vorlage für eine Session mit Datei, „Neue Session“,
 * Umbenennen, Dateisuche; die des Boards zeigt WorkflowView.vue), darüber die
 * Rückfragen (`dialogs.confirm`) und die Fragen beim Bearbeiten. Dazu die des
 * Worktrees: Vorlage zum Zusammenführen, die Rückfrage vor einem Start in einem
 * belegten Worktree und die Rückfragen beim Aufräumen (worktree-management/05,
 * 10, 11). Jeder ist ein `<dialog>` in der obersten Ebene; darum stehen sie ohne
 * Hülle nebeneinander.
 */
import { computed, defineAsyncComponent } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useEditingStore } from '../../stores/editing'
import { useSessionsStore } from '../../stores/sessions'
import { useDialogsStore } from '../../stores/dialogs'
import { useNewSessionStore } from '../../stores/new-session'
import { useWorktreesStore } from '../../stores/worktrees'
import { useWorktreePreparationStore } from '../../stores/worktree-preparation'
import { useWorkflowTemplatesStore } from '../../stores/workflow-templates'
import type { TemplateChoice } from '../../workflow/template-picker'
import { fileSessionContext } from '../../frame/workspace-view'
import AskDialog from './AskDialog.vue'
import ConfirmDialog from './ConfirmDialog.vue'
import NewSessionDialog from './NewSessionDialog.vue'
import RenameDialog from './RenameDialog.vue'
import LinkTicketDialog from '../workflow/LinkTicketDialog.vue'
import TemplatePicker from '../workflow/TemplatePicker.vue'
import WorktreeBusyDialog from './WorktreeBusyDialog.vue'
import type { NewSessionRequest } from '../../../../shared/new-session'
import { presetSubject, type SessionLink } from '../../sessions/dialog-preset'
import WorktreeMergePicker from '../sessions/WorktreeMergePicker.vue'

// Die Dateisuche erst beim ersten Öffnen laden: Sie gehört nicht zum ersten Bild (Budget des Einstiegs).
const FileSearch = defineAsyncComponent(() => import('../search/FileSearch.vue'))
const ShellRenameDialog = defineAsyncComponent(() => import('./ShellRenameDialog.vue'))
// Ebenso die Rückfragen beim Aufräumen eines Worktrees: selten und nie im ersten Bild.
const WorktreeCleanUpDialog = defineAsyncComponent(() => import('./WorktreeCleanUpDialog.vue'))
const WorktreeRemoveEntriesDialog = defineAsyncComponent(() => import('./WorktreeRemoveEntriesDialog.vue'))
// „Vorbereiten“ (worktree-management/20): ebenso selten.
const WorktreePrepareDialog = defineAsyncComponent(() => import('./WorktreePrepareDialog.vue'))

const emit = defineEmits<{ openFound: [path: string] }>()

const store = useSessionsStore()
const dialogs = useDialogsStore()
const newSessions = useNewSessionStore()
const workflowTemplates = useWorkflowTemplatesStore()
const worktrees = useWorktreesStore()
const preparation = useWorktreePreparationStore()
const edits = useEditingStore()
const t = useMessages()

const sessions = computed(() => store.sessions ?? [])
const open = computed(() => dialogs.open)

/**
 * „Neue Session mit Datei…“ im Explorer (session-templates/08): Die Datei steht
 * als Erwähnung im Prompt, an der Stelle von `{{datei}}` oder am Anfang. Bei
 * mehreren markierten Dateien stehen alle dort, durch Leerzeichen getrennt (10).
 * Der Satz unter dem Titel der Auswahl kommt aus `fileSessionContext`.
 */
function continueWithFile(choice: TemplateChoice): void {
  const file = open.value?.kind === 'file-session' ? open.value.mention : undefined
  dialogs.close()
  newSessions.openDialog({ name: '', prompt: workflowTemplates.promptOf(choice, { kind: 'session', file }) })
}

/**
 * „Starten“ im Dialog: Läuft im gewählten Worktree schon eine Session, fragt
 * erst die Rückfrage (worktree-management/05, Q12).
 */
function startFromDialog(request: NewSessionRequest, link?: SessionLink): void {
  const subject = presetSubject(open.value?.kind === 'new-session' ? open.value.preset : undefined)
  dialogs.close('new-session')
  void worktrees.start(request, link, subject, 'shown')
}
</script>

<template>
  <TemplatePicker
    v-if="open?.kind === 'file-session'"
    entry="session"
    none
    :subject="{ kind: 'session', file: open.mention }"
    :files="open.paths.length"
    :title="t.workflow.templates.picker.sessionTitle"
    :context="fileSessionContext(open.paths)"
    :start-label="t.workflow.templates.picker.continue"
    @close="dialogs.close()"
    @start="continueWithFile"
  />
  <NewSessionDialog
    v-else-if="open?.kind === 'new-session'"
    :preset="open.preset"
    @cancel="dialogs.close()"
    @start="startFromDialog"
  />
  <RenameDialog
    v-else-if="open?.kind === 'rename'"
    :key="open.sessionId"
    :session-id="open.sessionId"
    :sessions="sessions"
    @close="dialogs.close()"
  />
  <LinkTicketDialog
    v-else-if="open?.kind === 'link'"
    :key="open.sessionId"
    :session-id="open.sessionId"
    @close="dialogs.close('link')"
  />
  <ShellRenameDialog
    v-else-if="open?.kind === 'rename-shell'"
    :key="open.shellId"
    :shell-id="open.shellId"
    @close="dialogs.close('rename-shell')"
  />
  <FileSearch
    v-else-if="open?.kind === 'search'"
    @close="dialogs.close('search')"
    @open="(path) => emit('openFound', path)"
  />
  <WorktreeMergePicker v-if="worktrees.merging !== undefined" :key="worktrees.merging" :path="worktrees.merging" />
  <WorktreeBusyDialog v-if="worktrees.busyQuestion" :question="worktrees.busyQuestion" />
  <ConfirmDialog
    v-if="dialogs.question"
    :key="dialogs.question.id"
    :question="dialogs.question"
    @answer="dialogs.answer"
  />
  <AskDialog v-if="edits.asking" :key="edits.asking.id" :ask="edits.asking" />
  <WorktreeCleanUpDialog
    v-if="worktrees.cleaning"
    :key="worktrees.cleaning"
    :path="worktrees.cleaning"
    @close="worktrees.closeCleanUp"
  />
  <WorktreeRemoveEntriesDialog v-if="worktrees.removingEntries" @close="worktrees.closeRemoveEntries" />
  <WorktreePrepareDialog
    v-if="preparation.preparing"
    :key="preparation.preparing.path"
    :preparing="preparation.preparing"
  />
  <WorktreeCleanUpDialog
    v-if="worktrees.removingWorktree"
    keeps-branch
    :key="worktrees.removingWorktree"
    :path="worktrees.removingWorktree"
    @close="worktrees.closeRemoveWorktree"
  />
</template>

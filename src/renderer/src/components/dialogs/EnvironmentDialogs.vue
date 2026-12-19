<script setup lang="ts">
/**
 * Die modalen Dialoge über dem Hauptbereich (EnvironmentView.vue): der offene
 * aus `dialogs.open` (Vorlage für eine Session mit Datei, „Neue Session“,
 * Umbenennen; die Suche zeigt App.vue, die des Boards WorkflowView.vue), darüber die
 * Rückfragen (`dialogs.confirm`) und die Fragen beim Bearbeiten. Dazu die des
 * Worktrees: Vorlage zum Zusammenführen, die Rückfrage vor einem Start in einem
 * belegten Worktree und die Rückfragen beim Aufräumen (worktree-management/05,
 * 10, 11). Dazu die des Studios (Dev-URL, Session zuordnen, Designsystem importieren, duplizieren, löschen,
 * einrichten): Sie kommen auch aus
 * der rechten Seitenleiste, während die linke eingeklappt ist (design-studio/16). Dazu die Vertrauensfrage für
 * Erweiterungen aus dem Ordner (erweiterungen/11) und „Preise konfigurieren“ (kosten/08).
 * Jeder ist ein `<dialog>` in der obersten Ebene; darum stehen sie ohne Hülle
 * nebeneinander.
 */
import { computed, defineAsyncComponent } from 'vue'
import { useKeys } from '../../composables/use-keys'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useSettingsStore } from '../../stores/settings'
import { useMessages } from '../../composables/use-i18n'
import { useSessionsStore } from '../../stores/sessions'
import { useDialogsStore } from '../../stores/dialogs'
import { useNewSessionStore } from '../../stores/new-session'
import { useStudioStore } from '../../stores/studio'
import { useWorktreesStore } from '../../stores/worktrees'
import { useWorkflowTemplatesStore } from '../../stores/workflow-templates'
import type { TemplateChoice } from '../../workflow/template-picker'
import { fileSessionContext } from '../../frame/workspace-view'
import EnvironmentQuestions from './EnvironmentQuestions.vue'
import NewSessionDialog from './NewSessionDialog.vue'
import RenameDialog from './RenameDialog.vue'
import LinkTicketDialog from '../workflow/LinkTicketDialog.vue'
import StudioAssignDialog from '../studio/StudioAssignDialog.vue'
import StudioDevUrlDialog from '../studio/StudioDevUrlDialog.vue'
import StudioDesignSystemDialog from '../studio/StudioDesignSystemDialog.vue'
import StudioDesignSystemChooseDialog from '../studio/StudioDesignSystemChooseDialog.vue'
import StudioDesignSystemDeleteDialog from '../studio/StudioDesignSystemDeleteDialog.vue'
import { useStudioDesignSystemApplyStore } from '../../stores/studio-design-system-apply'
import { useStudioDesignSystemsStore } from '../../stores/studio-design-systems'
import ExtensionTrustQuestion from '../extensions/ExtensionTrustQuestion.vue'
import CostPricesWindowDialog from '../costs/CostPricesWindowDialog.vue'
import TemplatePicker from '../workflow/TemplatePicker.vue'
import type { NewSessionRequest } from '../../../../shared/new-session'
import { dialogRequest, presetSubject, templatePreset, type SessionLink } from '../../sessions/dialog-preset'

const ShellRenameDialog = defineAsyncComponent(() => import('./ShellRenameDialog.vue'))
// Der Dialog „Autopilot“ (always-on-agents/08): erst beim ersten Öffnen.
const AutopilotDialog = defineAsyncComponent(() => import('./AutopilotDialog.vue'))

const store = useSessionsStore()
const dialogs = useDialogsStore()
const newSessions = useNewSessionStore()
const workflowTemplates = useWorkflowTemplatesStore()
const worktrees = useWorktreesStore()
const studio = useStudioStore()
const designSystems = useStudioDesignSystemsStore()
/** „Designsystem wählen“ an einem Prototyp (design-systems/09). */
const designSystemApply = useStudioDesignSystemApplyStore()
/** Der Dialog eines Designsystems ohne Session (design-systems/06); Löschen hat einen eigenen (design-systems/12). */
const designSystemDialog = computed(() => {
  const request = designSystems.dialog
  return request && request.kind !== 'delete' ? request : undefined
})
const designSystemDeleting = computed(() => {
  const request = designSystems.dialog
  return request?.kind === 'delete' ? request.id : undefined
})
const t = useMessages()

const sessions = computed(() => store.sessions ?? [])
const open = computed(() => dialogs.open)

// Erst die geladene Umgebung hat Session-Befehle. Die Titelzeile gehört auch zur Startseite.
const settings = useSettingsStore()
const sidebar = useSidebarActions()
/** Ein Schnellstart-Platz; „Anbieter“ (`settings`) springt zur Gruppe der Seite Einstellungen (app-rahmen/76). */
function run(slot: keyof typeof settings.values.providerActions) {
  const action = settings.values.providerActions[slot]
  if (!action) return false
  if (action === 'settings') void sidebar.settings('providers')
  else newSessions.openDialog(action === 'dialog' ? undefined : { name: '', prompt: '', target: action })
}
useKeys({
  'provider-first': () => run('provider-first'),
  'provider-second': () => run('provider-second'),
  'provider-third': () => run('provider-third')
})

/**
 * „Neue Session mit Datei…“ im Explorer (session-templates/08): Die Datei steht
 * als Erwähnung im Prompt, an der Stelle von `{{datei}}` oder am Anfang. Bei
 * mehreren markierten Dateien stehen alle dort, durch Leerzeichen getrennt (10).
 * Der Satz unter dem Titel der Auswahl kommt aus `fileSessionContext`.
 */
function continueWithFile(choice: TemplateChoice): void {
  const file = open.value?.kind === 'file-session' ? open.value.mention : undefined
  dialogs.close()
  newSessions.openDialog({
    name: '',
    prompt: workflowTemplates.promptOf(choice, { kind: 'session', file }),
    ...templatePreset(choice.template)
  })
}

/**
 * „Starten“ im Dialog: Läuft im gewählten Worktree schon eine Session, fragt
 * erst die Rückfrage (worktree-management/05, Q12).
 */
function startFromDialog(request: NewSessionRequest, link?: SessionLink): void {
  const preset = open.value?.kind === 'new-session' ? open.value.preset : undefined
  const subject = presetSubject(preset)
  // Aus dem Studio: Nach dem Start gehört die Session zum Prototyp (design-studio/08, Q8)
  // und bekommt beim ersten Start das Werkzeug `report_result` (design-studio/24).
  const launch = dialogRequest(request, preset)
  dialogs.close('new-session')
  void worktrees.start(launch, link, subject, 'shown')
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
  <AutopilotDialog v-else-if="open?.kind === 'autopilot'" @close="dialogs.close('autopilot')" />
  <StudioDevUrlDialog
    v-if="studio.dialog?.kind === 'dev-url'"
    :key="studio.dialog.id"
    @close="studio.dialog = undefined"
  />
  <StudioAssignDialog
    v-else-if="studio.dialog?.kind === 'assign'"
    :key="studio.dialog.id"
    :prototype-id="studio.dialog.id"
    @close="studio.dialog = undefined"
  />
  <StudioDesignSystemDialog
    v-if="designSystemDialog"
    :key="JSON.stringify(designSystemDialog)"
    :request="designSystemDialog"
    @close="designSystems.closeDialog()"
  />
  <StudioDesignSystemDeleteDialog
    v-if="designSystemDeleting"
    :key="designSystemDeleting"
    :id="designSystemDeleting"
    @close="designSystems.closeDialog()"
  />
  <StudioDesignSystemChooseDialog
    v-if="designSystemApply.choosing"
    :key="designSystemApply.choosing"
    :prototype="designSystemApply.choosing"
    @close="designSystemApply.choosing = undefined"
  />
  <EnvironmentQuestions />
  <ExtensionTrustQuestion />
  <CostPricesWindowDialog />
</template>

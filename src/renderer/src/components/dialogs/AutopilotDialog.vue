<script setup lang="ts">
/**
 * Der Dialog „Autopilot“ (always-on-agents/08, Spec Abschnitt „Dialog
 * ‚Autopilot‘“, Q32–Q37, Q39), nach dem Clickdummy
 * `.scratch/autopilot-dialog/prototype/autopilot/`. Untertitel mit derselben
 * Formel wie der Knopf, darunter die Tickets.
 *
 * Der Fuß: „Einschalten“, „Ausschalten“ und „Fortsetzen“ wirken sofort (Q39).
 * Höchstens ein Hauptknopf. Die Einstellungen stehen seit app-rahmen/89 als
 * Abschnitt auf der Seite Einstellungen: Das Zahnrad im Kopf schließt den
 * Dialog und öffnet die Seite dort.
 */
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { RunQuestion } from '../../../../shared/autopilot/run-waits'
import type { Session } from '../../../../shared/session'
import { footerOf } from '../../autopilot/autopilot-dialog'
import { autopilotSummary } from '../../autopilot/autopilot-view'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useAutopilotStore, type AutopilotOutcome } from '../../stores/autopilot'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { useSessionPanesStore } from '../../stores/session-panes'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import AutopilotSubtitle from './AutopilotSubtitle.vue'
import AutopilotTickets from './AutopilotTickets.vue'
import './autopilot-dialog.css'

const emit = defineEmits<{ close: [] }>()

const autopilot = useAutopilotStore()
const board = useWorkflowStateStore()
const sidebar = useSidebarActions()
const slots = usePluginSlotsStore()
const t = useMessages()

const busy = ref(false)
const disabled = computed(() => busy.value || autopilot.view?.runningHeadless)
const failure = ref<string>()

const summary = computed(() => autopilotSummary(autopilot.view, board.config?.columns ?? []))
const footer = computed(() => footerOf(summary.value))

// Solange der Dialog offen ist, liest der Wächter auch ausgeschaltet (Q47).
onMounted(() => autopilot.dialogOpen(true))
onUnmounted(() => autopilot.dialogOpen(false))

/** Der Schalter: Ein Fehler steht im Fuß. */
async function run(action: () => Promise<AutopilotOutcome>): Promise<void> {
  if (disabled.value) return
  busy.value = true
  failure.value = undefined
  const result = await action()
  busy.value = false
  if (!result.ok) failure.value = t.value.autopilot.failed(result.failure.text)
}

const switchOn = () => run(() => autopilot.switchTo(true))
const switchOff = () => run(() => autopilot.switchTo(false))
const resume = () => run(() => autopilot.resume())

const toggleActions = { switchOn, switchOff, resume }

/** „Öffnen“ an einer Session in Arbeit: erst schließen. */
function openSession(session: Session): void {
  emit('close')
  void useSessionPanesStore().openSession(session)
}

/** „Zur Frage“ am wartenden Ticket: erst schließen, dann die Inbox an der Frage (agent-inbox/13). */
function openQuestion(question: RunQuestion): void {
  emit('close')
  void slots.openQuestion?.(question)
}

/** Das Zahnrad: schließt und öffnet die Seite Einstellungen beim Abschnitt Autopilot (app-rahmen/89). */
function openSettings(): void {
  emit('close')
  void sidebar.settings('autopilot')
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog config-sections autopilot-dialog"
    aria-labelledby="autopilot-title"
    :busy="busy"
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <div class="heading-text">
        <h1 id="autopilot-title">{{ t.autopilot.name }}</h1>
        <AutopilotSubtitle v-if="summary" :summary="summary" />
      </div>
      <button
        type="button"
        class="button quiet square settings"
        :title="t.autopilot.actions.settings"
        :aria-label="t.autopilot.actions.settings"
        @click="openSettings"
      >
        <AppIcon name="settings" />
      </button>
      <button
        type="button"
        class="button quiet close"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </header>

    <div class="dialog-body">
      <AutopilotTickets @open="openSession" @question="openQuestion" />
    </div>

    <div class="actions">
      <span class="left">
        <button
          v-for="action in footer.toggle"
          :key="action"
          type="button"
          class="button"
          :class="[action, { primary: footer.primary === action }]"
          :disabled="disabled"
          @click="toggleActions[action]"
        >
          {{ t.autopilot.actions[action] }}
        </button>
      </span>
      <p v-if="failure" class="failure" role="alert">{{ failure }}</p>
      <button type="button" class="button close-dialog" @click="emit('close')">
        {{ t.autopilot.actions.close }}
      </button>
    </div>
  </ModalDialog>
</template>

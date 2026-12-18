<script setup lang="ts">
/**
 * Der Dialog „Autopilot“ (always-on-agents/08, Spec Abschnitt „Dialog
 * ‚Autopilot‘“, Q31–Q37, Q39), nach dem Clickdummy
 * `.scratch/always-on-agents/prototype/autopilot/`. Untertitel mit derselben
 * Formel wie der Knopf; Reiter „Tickets“ (zuerst) und „Einstellungen“.
 *
 * Der Fuß: „Einschalten“, „Ausschalten“ und „Fortsetzen“ wirken sofort (Q39).
 * Die Felder im Reiter „Einstellungen“ ändern einen Entwurf, der erst mit
 * „Übernehmen“ gilt; „Verwerfen“ nimmt ihn zurück (Q31). Wer mit geändertem
 * Entwurf schließt, wird gefragt wie in „Workflow konfigurieren“. Höchstens ein
 * Hauptknopf.
 */
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import type { Session } from '../../../../shared/session'
import { footerOf, autopilotTabs, type AutopilotTab } from '../../autopilot/autopilot-dialog'
import { draftOf, draftTemplateRefusals, isDraftDirty, type AutopilotDraft } from '../../autopilot/autopilot-settings'
import { autopilotSummary } from '../../autopilot/autopilot-view'
import { useMessages } from '../../composables/use-i18n'
import { useAutopilotStore, type AutopilotOutcome } from '../../stores/autopilot'
import { useTerminalsStore } from '../../stores/terminals'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowTemplatesStore } from '../../stores/workflow-templates'
import { tabAfterKey } from '../../util/tabs'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import ConfigDiscardConfirm from '../ui/ConfigDiscardConfirm.vue'
import AutopilotSettings from './AutopilotSettings.vue'
import AutopilotSubtitle from './AutopilotSubtitle.vue'
import AutopilotTickets from './AutopilotTickets.vue'
import './autopilot-dialog.css'

const props = defineProps<{ tab?: AutopilotTab | undefined }>()
const emit = defineEmits<{ close: [] }>()

const autopilot = useAutopilotStore()
const board = useWorkflowStateStore()
const templates = useWorkflowTemplatesStore()
const t = useMessages()

// Ohne Angabe auf „Tickets“; von der Seite Einstellungen auf „Einstellungen“ (app-rahmen/75).
const tab = ref<AutopilotTab>(props.tab ?? 'tickets')
const draft = shallowRef<AutopilotDraft>()
const busy = ref(false)
const failure = ref<string>()
/** Schließen mit geändertem Entwurf: Der Fuß fragt erst. */
const confirming = ref(false)

const summary = computed(() => autopilotSummary(autopilot.view, board.config?.columns ?? []))
const dirty = computed(() => !!draft.value && !!autopilot.config && isDraftDirty(draft.value, autopilot.config))
const footer = computed(() => footerOf(summary.value?.tone, tab.value === 'settings' && dirty.value))
/** Vorlagen, deren Ziel das Ticket in der Auslöserspalte ließe (Q76): Solange es welche gibt, kein „Übernehmen“. */
const refusals = computed(() =>
  draft.value && board.config
    ? draftTemplateRefusals(draft.value, board.config, (entry) => ({
        offered: templates.templatesOf(entry),
        standard: templates.defaultTemplate(entry)
      }))
    : {}
)
const refused = computed(() => Object.keys(refusals.value).length > 0)

onMounted(async () => {
  // Solange der Dialog offen ist, liest der Wächter auch ausgeschaltet (Q47).
  autopilot.dialogOpen(true)
  // Fokus auf den offenen Reiter, wie im Clickdummy.
  document.getElementById(`autopilot-tab-${tab.value}`)?.focus()
  const saved = await autopilot.loadConfig()
  if (saved) draft.value = draftOf(saved)
})

onUnmounted(() => autopilot.dialogOpen(false))

const tabLabel = (one: AutopilotTab): string => t.value.autopilot.tabs[one]

function tabKey(event: KeyboardEvent): void {
  const next = tabAfterKey(event.key, tab.value, autopilotTabs)
  if (!next) return
  event.preventDefault()
  tab.value = next
  void nextTick(() => document.getElementById(`autopilot-tab-${next}`)?.focus())
}

function change(next: AutopilotDraft): void {
  draft.value = next
  confirming.value = false
}

function requestClose(): void {
  if (!dirty.value) return emit('close')
  confirming.value = true
}

function discard(): void {
  if (autopilot.config) draft.value = draftOf(autopilot.config)
  failure.value = undefined
}

/** Schalter und „Übernehmen“: Ein Fehler steht im Fuß. */
async function run(action: () => Promise<AutopilotOutcome>): Promise<void> {
  if (busy.value) return
  busy.value = true
  failure.value = undefined
  const result = await action()
  busy.value = false
  if (!result.ok) failure.value = t.value.autopilot.failed(result.failure.text)
}

const switchOn = () => run(() => autopilot.switchTo(true))
const switchOff = () => run(() => autopilot.switchTo(false))
const resume = () => run(() => autopilot.resume())

async function apply(): Promise<void> {
  const current = draft.value
  if (!current || refused.value) return
  await run(() => autopilot.apply(current))
  if (!failure.value && autopilot.config) draft.value = draftOf(autopilot.config)
}

const toggleActions = { switchOn, switchOff, resume }

/** „Öffnen“ an einer Session in Arbeit: erst schließen, wie jedes Schließen mit Rückfrage. */
function openSession(session: Session): void {
  if (dirty.value) return void (confirming.value = true)
  emit('close')
  void useTerminalsStore().openSession(session)
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog config-sections autopilot-dialog"
    aria-labelledby="autopilot-title"
    :busy="busy"
    @close="requestClose"
  >
    <header class="dialog-heading">
      <div class="heading-text">
        <h1 id="autopilot-title">{{ t.autopilot.name }}</h1>
        <AutopilotSubtitle v-if="summary" :summary="summary" />
      </div>
      <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="requestClose">
        <AppIcon name="close" />
      </button>
    </header>

    <div class="config-tabs" role="tablist" :aria-label="t.autopilot.name" @keydown="tabKey">
      <button
        v-for="one in autopilotTabs"
        :id="`autopilot-tab-${one}`"
        :key="one"
        type="button"
        role="tab"
        :aria-selected="tab === one"
        aria-controls="autopilot-panel"
        :tabindex="tab === one ? 0 : -1"
        @click="tab = one"
      >
        {{ tabLabel(one) }}
      </button>
    </div>

    <div id="autopilot-panel" class="dialog-body" role="tabpanel" :aria-labelledby="`autopilot-tab-${tab}`">
      <AutopilotTickets v-if="tab === 'tickets'" @open="openSession" />
      <AutopilotSettings v-else-if="draft" :draft="draft" :refusals="refusals" @change="change" />
    </div>

    <div class="actions">
      <ConfigDiscardConfirm v-if="confirming" @keep="confirming = false" @discard="emit('close')" />
      <template v-else>
        <span class="left">
          <button
            v-for="action in footer.toggle"
            :key="action"
            type="button"
            class="button"
            :class="[action, { primary: footer.primary === action }]"
            :disabled="busy"
            @click="toggleActions[action]"
          >
            {{ t.autopilot.actions[action] }}
          </button>
        </span>
        <p v-if="failure" class="failure" role="alert">{{ failure }}</p>
        <template v-if="footer.apply">
          <button type="button" class="button discard" :disabled="busy" @click="discard">
            {{ t.autopilot.actions.discard }}
          </button>
          <button type="button" class="button primary apply" :disabled="busy || refused" @click="apply">
            {{ t.autopilot.actions.apply }}
          </button>
        </template>
        <button v-else type="button" class="button close-dialog" @click="requestClose">
          {{ t.autopilot.actions.close }}
        </button>
      </template>
    </div>
  </ModalDialog>
</template>

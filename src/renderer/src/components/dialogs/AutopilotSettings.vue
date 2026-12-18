<script setup lang="ts">
/**
 * Der Reiter „Einstellungen“ im Dialog „Autopilot“ (always-on-agents/08, Q3,
 * Q8, Q15, Q16, Q26, Q35): Auslöserspalte, Gleichzeitigkeit, Features oder
 * Epics, Vorlage je Einstieg, Modell, Aufwand und Berechtigungsmodus. Jede
 * Änderung geht als neuer Entwurf an den Dialog; gespeichert wird erst mit
 * „Übernehmen“ (Q31).
 */
import { useGeminiModels } from '../../composables/use-gemini-models'
import { computed, shallowRef } from 'vue'
import { MAX_CONCURRENCY, type AutopilotScope } from '../../../../shared/autopilot/config'
import type { AutopilotEntry } from '../../../../shared/autopilot/unattended-start'
import {
  autopilotTemplateEntries,
  chosenTemplate,
  draftWaiting,
  permissionChoice,
  sessionChoices,
  shownTrigger,
  templateGroups,
  triggerChoices,
  withEffort,
  withModel,
  withPermissionMode,
  withTemplate,
  type TemplateRefusal,
  type AutopilotDraft
} from '../../autopilot/autopilot-settings'
import { columnTitleOf } from '../../autopilot/autopilot-view'
import { useMessages } from '../../composables/use-i18n'
import { useAutopilotStore } from '../../stores/autopilot'
import { useSessionsStore } from '../../stores/sessions'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowTemplatesStore } from '../../stores/workflow-templates'
import { useWorktreesStore } from '../../stores/worktrees'
import AutopilotFeaturePick from './AutopilotFeaturePick.vue'
import AutopilotTemplatePick from './AutopilotTemplatePick.vue'

const props = defineProps<{
  draft: AutopilotDraft
  /** Je Einstieg, warum „Übernehmen“ seine Vorlage ablehnt (Q76); der Dialog prüft. */
  refusals?: Partial<Record<AutopilotEntry, TemplateRefusal>>
}>()
const emit = defineEmits<{ change: [draft: AutopilotDraft] }>()

const board = useWorkflowStateStore()
const templates = useWorkflowTemplatesStore()
const worktrees = useWorktreesStore()
const sessions = useSessionsStore()
const autopilot = useAutopilotStore()
const t = useMessages()

const set = (fields: Partial<AutopilotDraft>): void => emit('change', { ...props.draft, ...fields })
const valueOf = (event: Event): string => (event.target as HTMLSelectElement).value

const columns = computed(() => (board.config ? triggerChoices(board.config) : []))
/** „· m in Ready“ neben „n ausgewählt“: was der Entwurf holen würde, aus Board, Worktrees und Sessions. */
const waiting = computed(() => {
  const workflow = board.config
  if (!workflow) return undefined
  const { features, tickets } = board
  const doneInMain = board.snapshot?.doneInMain
  const input = {
    workflow,
    features,
    tickets,
    doneInMain,
    worktrees: worktrees.worktrees,
    sessions: sessions.sessions ?? []
  }
  return draftWaiting(props.draft, input, autopilot.view?.starting)
})
const trigger = computed(() => (board.config ? shownTrigger(props.draft.trigger, board.config) : ''))
const concurrencies = Array.from({ length: MAX_CONCURRENCY }, (_, at) => at + 1)
// `m()` in `sessionChoices` liest die Sprache: Die Beschriftungen folgen jedem Wechsel.
const choices = computed(() => sessionChoices())

/** Die zuletzt gewählten Features, damit „Alle“ und zurück nichts verwirft. */
const lastPicked = shallowRef<AutopilotScope>(
  props.draft.scope.kind === 'picked' ? props.draft.scope : { kind: 'picked', features: [], epics: [] }
)
function setScope(kind: AutopilotScope['kind']): void {
  if (props.draft.scope.kind === 'picked') lastPicked.value = props.draft.scope
  set({ scope: kind === 'all' ? { kind: 'all' } : lastPicked.value })
}

const setTemplate = (entry: AutopilotEntry, id: string): void =>
  emit('change', withTemplate(props.draft, entry, id, templates.defaultTemplate(entry)?.id))

/**
 * Je Einstieg die Auswahl der Vorlage: die geltende, die Gruppen nach Herkunft
 * und das Wort, wenn „Übernehmen“ sie ablehnt (Q76), mit dem Titel der Auslöserspalte.
 */
const templateFields = computed(() =>
  autopilotTemplateEntries.map(({ entry, label }) => {
    const offered = templates.templatesOf(entry)
    const refusal = props.refusals?.[entry]
    const column = columnTitleOf(trigger.value, board.config?.columns ?? [])
    return {
      entry,
      label,
      value: chosenTemplate(props.draft, entry, { offered, standard: templates.defaultTemplate(entry) })?.id ?? '',
      groups: templateGroups(offered),
      refusal: refusal && t.value.autopilot.settings.targetRefused[refusal](column)
    }
  })
)

const gemini = useGeminiModels(() => props.draft.provider === 'gemini')
const selectedProvider = computed(() => props.draft.provider ?? 'claude')
const offeredModels = computed(() =>
  selectedProvider.value === 'gemini'
    ? [
        { value: '', label: t.value.autopilot.settings.standard },
        ...gemini.value.map((value) => ({ value, label: value }))
      ]
    : choices.value.models
)
function setProvider(value: string) {
  const { model: _model, permissionMode: _mode, provider: _provider, ...rest } = props.draft
  emit('change', value === 'gemini' ? { ...rest, provider: 'gemini' } : rest)
}
function setModel(value: string) {
  if (props.draft.provider !== 'gemini') return emit('change', withModel(props.draft, value))
  set({ model: gemini.value.find((id) => id === value) })
}
const setEffort = (value: string): void => emit('change', withEffort(props.draft, value))
const setMode = (value: string): void => emit('change', withPermissionMode(props.draft, value))
</script>

<template>
  <section class="group" aria-labelledby="autopilot-pick">
    <h2 id="autopilot-pick">{{ t.autopilot.settings.pick }}</h2>
    <div class="pair">
      <label class="field">
        <span class="caption">{{ t.autopilot.settings.column }}</span>
        <select
          class="trigger"
          :value="trigger"
          :disabled="!columns.length"
          @change="set({ trigger: valueOf($event) })"
        >
          <option v-for="column in columns" :key="column.id" :value="column.id">{{ column.title }}</option>
        </select>
      </label>
      <label class="field">
        <span class="caption">{{ t.autopilot.settings.concurrency }}</span>
        <select
          class="concurrency"
          :value="String(draft.concurrency)"
          @change="set({ concurrency: Number(valueOf($event)) })"
        >
          <option v-for="count in concurrencies" :key="count" :value="String(count)">{{ count }}</option>
        </select>
      </label>
    </div>
    <div class="field">
      <span id="autopilot-scope" class="caption">{{ t.autopilot.settings.features }}</span>
      <div class="radio-row" role="radiogroup" aria-labelledby="autopilot-scope">
        <label
          ><input
            type="radio"
            name="autopilot-scope"
            value="all"
            :checked="draft.scope.kind === 'all'"
            @change="setScope('all')"
          />
          {{ t.autopilot.settings.all }}</label
        >
        <label
          ><input
            type="radio"
            name="autopilot-scope"
            value="picked"
            :checked="draft.scope.kind === 'picked'"
            @change="setScope('picked')"
          />
          {{ t.autopilot.settings.picked }}</label
        >
      </div>
    </div>
    <AutopilotFeaturePick
      v-if="draft.scope.kind === 'picked'"
      :scope="draft.scope"
      :features="board.features"
      :epics="board.config?.epics ?? []"
      :waiting="waiting"
      @change="(scope) => set({ scope })"
    />
  </section>

  <section class="group" aria-labelledby="autopilot-templates">
    <h2 id="autopilot-templates">{{ t.autopilot.settings.templates }}</h2>
    <div class="pair">
      <AutopilotTemplatePick
        v-for="field in templateFields"
        :key="field.entry"
        :entry="field.entry"
        :caption="t.autopilot.settings[field.label]"
        :value="field.value"
        :groups="field.groups"
        :refusal="field.refusal"
        @change="(id) => setTemplate(field.entry, id)"
      />
    </div>
  </section>

  <section class="group" aria-labelledby="autopilot-session">
    <h2 id="autopilot-session">{{ t.autopilot.settings.session }}</h2>
    <label class="field"
      ><span class="caption">{{ t.sessionDialogs.newSession.provider }}</span>
      <select class="provider" :value="selectedProvider" @change="setProvider(valueOf($event))">
        <option value="claude">{{ t.providerSettings.claudeShort }}</option>
        <option value="gemini">{{ t.providerSettings.gemini }}</option>
      </select>
    </label>
    <div class="triple">
      <label class="field">
        <span class="caption">{{ t.autopilot.settings.model }}</span>
        <select class="model" :value="draft.model ?? ''" @change="setModel(valueOf($event))">
          <option v-for="option in offeredModels" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </label>
      <label class="field">
        <span class="caption">{{ t.autopilot.settings.effort }}</span>
        <select class="effort" :value="draft.effort ?? ''" @change="setEffort(valueOf($event))">
          <option v-for="option in choices.efforts" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </label>
      <label v-if="draft.provider !== 'gemini'" class="field">
        <span class="caption">{{ t.autopilot.settings.permissionMode }}</span>
        <select class="permission-mode" :value="permissionChoice(draft)" @change="setMode(valueOf($event))">
          <option v-for="option in choices.permissionModes" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </label>
    </div>
  </section>
</template>

<style scoped>
/* Felder wie im Dialog „Neue Session“; Aussehen der Auswahl: styles/fields.css. */
select {
  width: 100%;
}

.pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
}

.triple {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.radio-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
}

.radio-row label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
}

@media (max-width: 760px) {
  .pair,
  .triple {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

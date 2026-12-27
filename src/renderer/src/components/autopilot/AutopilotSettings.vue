<script setup lang="ts">
/**
 * Die Felder des Abschnitts Autopilot der Seite Einstellungen (always-on-agents/08, Q3, Q8, Q15, Q16, Q26, Q35;
 * app-rahmen/89): Auslöserspalte, Gleichzeitigkeit, Zeitgrenze (laufgrenzen/05), Features oder Epics, Vorlage je Einstieg, Anbieter, Modell, Aufwand
 * und Profil (cli-aufrufe Q45), je eine Zeile (`SettingsRow`) unter „Abholen“, „Vorlagen“ und „Session“. Jede Änderung geht
 * als neuer Entwurf an den Abschnitt (`SettingsAutopilot.vue`); der schreibt nach der Frist.
 */
import { useOfferedModels } from '../../composables/use-offered-models'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { usePluginStates } from '../../composables/use-plugin-states'
import { computed, shallowRef, onMounted } from 'vue'
import { MAX_CONCURRENCY, type AutopilotScope } from '../../../../shared/autopilot/config'
import type { AutopilotEntry } from '../../../../shared/autopilot/unattended-start'
import {
  autopilotTemplateEntries,
  chosenTemplate,
  draftWaiting,
  profileChoice,
  sessionChoices,
  shownTrigger,
  templateGroups,
  timeLimitChoice,
  triggerChoices,
  withEffort,
  withModel,
  withProfile,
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
import SettingsRow from '../settings/SettingsRow.vue'
import AutopilotFeaturePick from './AutopilotFeaturePick.vue'
import AutopilotTemplatePick from './AutopilotTemplatePick.vue'

const props = defineProps<{
  draft: AutopilotDraft
  /** Je Einstieg, warum der Abschnitt seine Vorlage ablehnt und nicht schreibt (Q76); der Abschnitt prüft. */
  refusals?: Partial<Record<AutopilotEntry, TemplateRefusal>>
}>()
const emit = defineEmits<{ change: [draft: AutopilotDraft] }>()

const board = useWorkflowStateStore()
const templates = useWorkflowTemplatesStore()
const worktrees = useWorktreesStore()
const sessions = useSessionsStore()
const autopilot = useAutopilotStore()
const prs = usePullRequestsStore()
const { running } = usePluginStates()
onMounted(() => {
  if (running.value.has('pull-requests') && !prs.loading) void prs.load()
})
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
  return draftWaiting(props.draft, input, autopilot.view?.starting, prs.items)
})
const trigger = computed(() => (board.config ? shownTrigger(props.draft.trigger, board.config) : ''))
const timeLimit = computed(() => timeLimitChoice(props.draft))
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
 * und das Wort, wenn der Abschnitt sie ablehnt (Q76), mit dem Titel der Auslöserspalte.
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

const gemini = useOfferedModels(() => (props.draft.provider === 'gemini' ? 'gemini' : undefined))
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
  const { model: _model, profile: _profile, provider: _provider, ...rest } = props.draft
  emit('change', value === 'gemini' ? { ...rest, provider: 'gemini' } : rest)
}
function setModel(value: string) {
  if (props.draft.provider !== 'gemini') return emit('change', withModel(props.draft, value))
  set({ model: gemini.value.find((id) => id === value) })
}
const setEffort = (value: string): void => emit('change', withEffort(props.draft, value))
const setProfile = (value: string): void => emit('change', withProfile(props.draft, value))
</script>

<template>
  <section aria-labelledby="autopilot-pick">
    <h2 id="autopilot-pick">{{ t.autopilot.settings.pick }}</h2>
    <SettingsRow :label="t.autopilot.settings.column" setting="autopilot-column">
      <select class="trigger" :value="trigger" :disabled="!columns.length" @change="set({ trigger: valueOf($event) })">
        <option v-for="column in columns" :key="column.id" :value="column.id">{{ column.title }}</option>
      </select>
    </SettingsRow>
    <SettingsRow :label="t.autopilot.settings.concurrency" setting="autopilot-concurrency">
      <select
        class="concurrency"
        :value="String(draft.concurrency)"
        @change="set({ concurrency: Number(valueOf($event)) })"
      >
        <option v-for="count in concurrencies" :key="count" :value="String(count)">{{ count }}</option>
      </select>
    </SettingsRow>
    <SettingsRow :label="t.autopilot.settings.timeLimit" setting="autopilot-time-limit">
      <select class="time-limit" :value="String(timeLimit.value)" @change="set({ timeLimit: Number(valueOf($event)) })">
        <option v-for="count in timeLimit.choices" :key="count" :value="String(count)">
          {{ t.autopilot.settings.minutes(count) }}
        </option>
      </select>
    </SettingsRow>
    <SettingsRow :label="t.autopilot.settings.features" setting="autopilot-features" group>
      <span class="radio-row" role="radiogroup" :aria-label="t.autopilot.settings.features">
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
      </span>
    </SettingsRow>
    <AutopilotFeaturePick
      v-if="draft.scope.kind === 'picked'"
      :scope="draft.scope"
      :features="board.features"
      :epics="board.config?.epics ?? []"
      :waiting="waiting"
      @change="(scope) => set({ scope })"
    />
  </section>

  <section aria-labelledby="autopilot-templates">
    <h2 id="autopilot-templates">{{ t.autopilot.settings.templates }}</h2>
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
  </section>

  <section aria-labelledby="autopilot-session">
    <h2 id="autopilot-session">{{ t.autopilot.settings.session }}</h2>
    <SettingsRow :label="t.sessionDialogs.newSession.provider" setting="autopilot-provider">
      <select class="provider" :value="selectedProvider" @change="setProvider(valueOf($event))">
        <option value="claude">{{ t.providerSettings.claudeShort }}</option>
        <option value="gemini">{{ t.providerSettings.gemini }}</option>
      </select>
    </SettingsRow>
    <SettingsRow :label="t.autopilot.settings.model" setting="autopilot-model">
      <select class="model" :value="draft.model ?? ''" @change="setModel(valueOf($event))">
        <option v-for="option in offeredModels" :key="option.value" :value="option.value">{{ option.label }}</option>
      </select>
    </SettingsRow>
    <SettingsRow :label="t.autopilot.settings.effort" setting="autopilot-effort">
      <select class="effort" :value="draft.effort ?? ''" @change="setEffort(valueOf($event))">
        <option v-for="option in choices.efforts" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
      </select>
    </SettingsRow>
    <SettingsRow
      v-if="draft.provider !== 'gemini'"
      :label="t.autopilot.settings.permissionMode"
      setting="autopilot-permission-mode"
    >
      <select class="permission-mode" :value="profileChoice(draft)" @change="setProfile(valueOf($event))">
        <option v-for="option in choices.profiles" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
      </select>
    </SettingsRow>
  </section>
</template>

<style scoped>
/* Die Zeilen selbst: settings-page.css. Hier nur „Alle“ und „Ausgewählte“ nebeneinander. */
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
</style>

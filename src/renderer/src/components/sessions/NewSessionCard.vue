<script setup lang="ts">
/**
 * Die Karte „Neue Session“ vorn im Raster (EnvironmentView.vue): Ein Klick
 * startet sofort, Alt+Klick und „Mit Optionen“ öffnen den Dialog, „Vorlage
 * wählen …“ daneben die Vorlagen für eine Session ohne Feature. Der Schalter
 * „Worktree“, ein Kästchen mittig darunter, legt fest, ob sie in einem neuen
 * Worktree startet (worktree-management/05); der Dialog übernimmt ihn. In der Ansicht eines
 * Worktrees (`worktree`, Q28) startet alles in ihm, ohne Schalter; fehlt sein
 * Ordner, ist die Karte gesperrt. In der Ansicht des Hauptordners (Q29)
 * ebenso ohne Schalter: Dort startet alles im Hauptordner. „Neues Terminal“
 * startet ebenso dort (worktree-management/22).
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { followValue } from '../../../../shared/contract/follow-value'
import { api } from '../../app/api'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import { choiceSummary } from '../../sessions/new-session-options'
import { measureAfterPaint } from '../../util/performance'
import { reportError } from '../../errors/report-error'
import { useSettingsStore } from '../../stores/settings'
import { useStartupStore } from '../../stores/startup'
import { useNewSessionStore } from '../../stores/new-session'
import { useShellsStore } from '../../stores/shells'
import { useWorkflowTemplatesStore } from '../../stores/workflow-templates'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import type { TemplateChoice } from '../../workflow/template-picker'
import AppIcon from '../ui/AppIcon.vue'
import TemplateSplitButton from '../workflow/TemplateSplitButton.vue'
import { useWorktreesStore } from '../../stores/worktrees'
import { NO_WORKTREE } from '../../sessions/worktree-choice'
import WorktreeSwitch from './WorktreeSwitch.vue'
import ProviderQuickStart from './ProviderQuickStart.vue'
import { templatePreset } from '../../sessions/dialog-preset'
import { targets, sameTarget } from '../../../../shared/provider-settings'
import { useProviderSettingsStore } from '../../stores/provider-settings'
import { providerName } from '../../sessions/session-identity'

const props = defineProps<{
  /** Der Worktree der Ansicht, in dem die Session startet; `NO_WORKTREE` der Hauptordner, ohne ihn das ganze Raster. */
  worktree?: string | undefined
  /** Die Startaktionen in einer Werkzeugzeile über der Tabelle. */
  compact?: boolean
}>()

const newSessions = useNewSessionStore()
const shells = useShellsStore()
const workflowTemplates = useWorkflowTemplatesStore()
const workflowState = useWorkflowStateStore()
const worktrees = useWorktreesStore()
/** Der Schalter der freien Session: ohne Ticket und Feature. */
const freeSession = {}
/** Ohne Claude Code führt die Karte zur Wahl der Session-Art. */
const startup = useStartupStore()
const settings = useSettingsStore()
const providers = useProviderSettingsStore()
const agent = computed(() => !providers.backgroundDefault)
const t = useMessages()
const targetLabel = computed(() => {
  const target = providers.preferred
  if (!target) return t.value.providerSettings.idle
  if (sameTarget(target, targets.direct)) return t.value.providerSettings.direct
  if (sameTarget(target, targets.chat)) return t.value.providerSettings.chat
  return providerName(target.instanceId, t.value.providerSettings) + ' · ' + t.value.providerSettings[target.kind]
})

/** Der Worktree der Ansicht, wenn sie einen zeigt; ohne den Hauptordner und das ganze Raster. */
const viewWorktree = computed(() =>
  props.worktree === undefined || props.worktree === NO_WORKTREE ? undefined : props.worktree
)
/** Der Ordner des Worktrees der Ansicht fehlt (Zustand „fehlt“). */
const missing = computed(
  () => worktrees.worktrees.find(({ path }) => path === viewWorktree.value)?.state?.kind === 'missing'
)

/** Ohne Claude Code bleibt die Auswahl der Session-Art im Dialog erreichbar. */
const disabled = computed(() => {
  if (viewWorktree.value === undefined) return false
  return missing.value || !worktrees.offers.startIn
})

/** Die gemerkte Wahl für den Schnellstart, kurz: „opus · plan · src/api“. Leer bei „Standard“. */
const quickChoices = ref('')
let stopChoices: (() => void) | undefined

/** Der Dialog „Neue Session“, in der Ansicht eines Worktrees mit ihm gewählt. */
function openDialog(prompt?: string): void {
  if (prompt === undefined && props.worktree === undefined) return newSessions.openDialog()
  newSessions.openDialog({ name: '', prompt: prompt ?? '', worktree: props.worktree })
}

/** Mit Alt öffnet sich der Dialog, sonst startet sofort eine Session. */
async function newSessionClicked(event: MouseEvent) {
  if (event.altKey || agent.value || startup.sessionBlock || !(await providers.refreshBackground())) return openDialog()
  quickBackground()
}
function quickBackground() {
  if (startup.sessionBlock || agent.value) {
    newSessions.openDialog({ name: '', prompt: '', target: targets.background, worktree: props.worktree })
    return
  }
  // Im Worktree der Ansicht, oder mit Schalter: erst Basis und Name des neuen Worktrees, dann der Start (05).
  if (worktrees.quickStartIn(props.worktree, workflowState.config?.worktreeDefault ?? false)) return
  // Der Rahmen soll unter 100 ms stehen: in einer Aufzeichnung zu sehen.
  const clickedAt = performance.now()
  void newSessions.startNewSession()
  measureAfterPaint('minimap.sessions.new-frame', clickedAt)
}

/**
 * „Vorlage wählen …“ neben „Mit Optionen“ (session-templates/07): Die gewählte Vorlage
 * für eine Session ohne Feature füllt den Prompt im Dialog „Neue Session“;
 * Ordner, Worktree und Modell wählt man dort.
 */
function continueWithTemplate(choice: TemplateChoice): void {
  const { id, agent, provider, model } = choice.template
  settings.set(
    'recentSessionTemplates',
    [id, ...settings.values.recentSessionTemplates.filter((item) => item !== id)].slice(0, 3)
  )
  const prompt = workflowTemplates.promptOf(choice, { kind: 'session' })
  if (!agent && !provider && !model) return openDialog(prompt)
  newSessions.openDialog({ name: '', prompt, worktree: props.worktree, ...templatePreset(choice.template) })
}

onMounted(() => {
  void providers.load().catch(() => {
    providers.current = undefined
  })
  stopChoices = followValue(
    api.newSession.onChoicesChanged,
    api.newSession.choices,
    (choices) => (quickChoices.value = choiceSummary(choices)),
    { onError: (error) => reportError('Gemerkte Wahl lesen', error) }
  )
})
onBeforeUnmount(() => stopChoices?.())
</script>

<template>
  <div class="new-card" :class="{ compact }">
    <button
      type="button"
      class="new-session"
      :class="{ button: compact, primary: compact }"
      :disabled="disabled"
      :title="
        agent
          ? targetLabel
          : (startup.sessionBlockText ??
            t.environment.view.newSessionHint(shortcut.command('new-session'), shortcut.command('new-session-dialog')))
      "
      aria-describedby="new-session-hint"
      @click="newSessionClicked"
    >
      <span class="new-icon"><AppIcon name="plus" /></span>
      {{ t.environment.common.newSession }}
      <!-- Was der Schnellstart nimmt, wenn es vom Standard abweicht (U10). -->
      <small v-if="agent && providers.preferred" class="quick-choices">{{ targetLabel }}</small>
      <small v-else-if="startup.claudeUnavailable" class="claude-unavailable">{{
        t.environment.background.claudeUnavailable
      }}</small>
      <small v-else-if="startup.claudePending" class="claude-pending">{{ t.environment.background.claude }}</small>
      <small v-else-if="!agent && quickChoices" class="quick-choices truncate">{{ quickChoices }}</small>
    </button>
    <WorktreeSwitch
      v-if="worktree === undefined && !agent"
      class="new-worktree"
      checkbox
      :subject="freeSession"
      :disabled="disabled"
    />
    <!-- Zwei klar beschriftete Knöpfe; „Vorlage wählen …“ öffnet die Vorlagen, „Weiter“ führt in den Dialog. -->
    <div class="new-actions">
      <button type="button" class="button quiet new-options small" :disabled="disabled" @click="openDialog()">
        {{ t.environment.view.withOptions }}
      </button>
      <ProviderQuickStart
        v-if="!disabled"
        :worktree="worktree"
        @template="continueWithTemplate({ template: $event })"
        @background="quickBackground"
      />
      <TemplateSplitButton
        class="new-template"
        entry="session"
        :subject="() => ({ kind: 'session' })"
        arrow-class="button quiet new-options small"
        :label="t.workflow.templates.picker.withTemplate"
        :start-label="t.workflow.templates.picker.continue"
        :picker-title="t.workflow.templates.picker.sessionTitle"
        :disabled="disabled"
        @start="continueWithTemplate"
      />
      <!-- Eine Shell braucht kein Claude: Nichts, was Sessions sperrt, sperrt sie (terminal/42); nur ein fehlender Worktree. -->
      <button
        type="button"
        class="button quiet new-options new-terminal small"
        :disabled="missing"
        @click="shells.openHere()"
      >
        <AppIcon name="terminal" />
        {{ t.environment.shell.newTerminal }}
      </button>
    </div>
    <!-- Was sonst nur der Tooltip sagt, auch für die Tastatur (U25). -->
    <span id="new-session-hint" class="visually-hidden">
      {{
        agent || startup.sessionBlock
          ? t.sessionDialogs.newSession.native.kind
          : t.environment.view.newSessionHint(shortcut.command('new-session'), shortcut.command('new-session-dialog'))
      }}
    </span>
  </div>
</template>

<style scoped>
/* Grundform in styles/components.css; hier die Knopfzeile darunter. */
.new-card {
  gap: 7px;
  /* Die Knopfzeile hält Abstand zum Rand, auch wenn die schmale Kachel knapp wird. */
  padding-bottom: 16px;
}

.new-card.compact {
  flex-direction: row;
  justify-content: flex-start;
  flex-wrap: wrap;
  min-height: 0;
  gap: 8px 12px;
  padding: 0;
  background: transparent;
  border: 0;
}

.compact .new-session {
  display: inline-flex;
  flex-wrap: wrap;
  justify-content: flex-start;
  max-width: 100%;
  min-height: 34px;
  gap: 7px;
  padding: 6px 11px;
  color: var(--on-primary);
  background: var(--primary-fill);
  border-radius: var(--radius-m);
  font-size: var(--text-m);
}

.compact .new-session:hover:not(:disabled) {
  background: var(--primary-fill-hover);
}

.compact .new-session::after {
  content: none;
}

.compact .new-session:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.compact .new-icon {
  width: 16px;
  height: 16px;
  background: transparent;
  color: inherit;
}

.compact .quick-choices,
.compact .claude-unavailable,
.compact .claude-pending {
  color: inherit;
}

.compact .new-actions {
  justify-content: flex-start;
  margin: 0;
}

.quick-choices {
  max-width: 100%;
  color: var(--muted);
  font: 400 var(--text-s) var(--mono);
}

.new-actions {
  /* Über der Fläche von „Neue Session“ (::after): Ein Klick hier startet keine Session. */
  position: relative;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  margin-top: -2px;
}

/* Über der Fläche von „Neue Session“ (::after), mittig unter dem Knopf; ein Klick schaltet nur. */
.new-worktree {
  position: relative;
  margin: -14px 0 4px;
}

.compact .new-worktree {
  margin: 0;
}

.new-terminal {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.new-terminal :deep(svg) {
  width: 13px;
  height: 13px;
}

.claude-pending {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 400;
}

.claude-unavailable {
  color: var(--red);
  font-size: var(--text-s);
  font-weight: 400;
}
</style>

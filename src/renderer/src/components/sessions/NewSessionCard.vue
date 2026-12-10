<script setup lang="ts">
/**
 * Die Karte „Neue Session“ vorn im Raster (EnvironmentView.vue): Ein Klick
 * startet sofort, Alt+Klick und „Mit Optionen“ öffnen den Dialog, „Vorlage
 * wählen …“ daneben die Vorlagen für eine Session ohne Feature. Der Schalter
 * „Worktree“ daneben legt fest, ob sie in einem neuen Worktree startet
 * (worktree-management/05); der Dialog übernimmt ihn.
 */
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { followValue } from '../../../../shared/contract/follow-value'
import { api } from '../../app/api'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import { choiceSummary } from '../../sessions/new-session-options'
import { measureAfterPaint } from '../../shell/performance'
import { reportError } from '../../shell/report-error'
import { useStartupStore } from '../../stores/startup'
import { useNewSessionStore } from '../../stores/new-session'
import { useWorkflowStore, type TemplateChoice } from '../../stores/workflow'
import AppIcon from '../frame/AppIcon.vue'
import TemplateSplitButton from '../workflow/TemplateSplitButton.vue'
import { NO_WORKTREE } from '../../sessions/worktree-choice'
import { useWorktreesStore } from '../../stores/worktrees'
import WorktreeSwitch from './WorktreeSwitch.vue'

const newSessions = useNewSessionStore()
const workflow = useWorkflowStore()
const worktrees = useWorktreesStore()
/** Der Schalter der freien Session: ohne Ticket und Feature. */
const freeSession = {}
/** Solange Claude Code nicht bereit ist, ist die Karte aus und sagt warum (app-rahmen/32). */
const startup = useStartupStore()
const t = useMessages()

/** Die gemerkte Wahl für den Schnellstart, kurz: „opus · plan · src/api“. Leer bei „Standard“. */
const quickChoices = ref('')
let stopChoices: (() => void) | undefined

/** Mit Alt öffnet sich der Dialog, sonst startet sofort eine Session. */
function newSessionClicked(event: MouseEvent): void {
  if (event.altKey) return newSessions.openDialog()
  // Mit Schalter: erst Basis und Name des neuen Worktrees, dann der Start (worktree-management/05).
  const choice = worktrees.choiceFor(freeSession, workflow.worktreeDefault)
  if (choice !== NO_WORKTREE) return void worktrees.quickStart(choice)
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
  newSessions.openDialog({ name: '', prompt: workflow.promptOf(choice, { kind: 'session' }) })
}

onMounted(() => {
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
  <div class="new-card" :class="{ unavailable: !!startup.sessionBlock }">
    <button
      type="button"
      class="new-session"
      :disabled="!!startup.sessionBlock"
      :title="
        startup.sessionBlockText ??
        t.environment.view.newSessionHint(shortcut.command('newSession'), shortcut.command('newSessionDialog'))
      "
      aria-describedby="new-session-hint"
      @click="newSessionClicked"
    >
      <span class="new-icon"><AppIcon name="plus" /></span>
      {{ t.environment.common.newSession }}
      <!-- Was der Schnellstart nimmt, wenn es vom Standard abweicht (U10). -->
      <small v-if="startup.claudeUnavailable" class="claude-unavailable">{{
        t.environment.background.claudeUnavailable
      }}</small>
      <small v-else-if="startup.claudePending" class="claude-pending">{{ t.environment.background.claude }}</small>
      <small v-else-if="quickChoices" class="quick-choices">{{ quickChoices }}</small>
    </button>
    <!-- Zwei klar beschriftete Knöpfe; „Vorlage wählen …“ öffnet die Vorlagen, „Weiter“ führt in den Dialog. -->
    <div class="new-actions">
      <button
        type="button"
        class="button quiet new-options"
        :disabled="!!startup.sessionBlock"
        @click="newSessions.openDialog()"
      >
        {{ t.environment.view.withOptions }}
      </button>
      <TemplateSplitButton
        class="new-template"
        entry="session"
        :subject="() => ({ kind: 'session' })"
        arrow-class="button quiet new-options"
        :label="t.workflow.templates.picker.choose"
        :start-label="t.workflow.templates.picker.continue"
        :picker-title="t.workflow.templates.picker.sessionTitle"
        :disabled="!!startup.sessionBlock"
        @start="continueWithTemplate"
      />
      <WorktreeSwitch class="quiet new-options" :subject="freeSession" :disabled="!!startup.sessionBlock" />
    </div>
    <!-- Was sonst nur der Tooltip sagt, auch für die Tastatur (U25). -->
    <span id="new-session-hint" class="visually-hidden">
      {{ t.environment.view.newSessionHint(shortcut.command('newSession'), shortcut.command('newSessionDialog')) }}
    </span>
  </div>
</template>

<style scoped>
.new-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 178px;
  /* Die Knopfzeile hält Abstand zum Rand, auch wenn die schmale Kachel knapp wird. */
  padding-bottom: 16px;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-l);
  background: var(--inset);
}

.new-session {
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: 16px;
  color: var(--text);
  background: transparent;
  border: 0;
  font-size: var(--text-l);
  font-weight: 670;
  cursor: pointer;
}

.new-session::after {
  position: absolute;
  inset: 0;
  border-radius: var(--radius-l);
  content: '';
}

.new-session:focus-visible {
  outline: 0;
}

.new-session:focus-visible::after {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.new-card:hover {
  border-color: var(--line-accent);
  background: var(--accent-bg);
}

.new-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: var(--radius-m);
  color: var(--accent);
  background: var(--selected);
}

.quick-choices {
  max-width: 100%;
  overflow: hidden;
  color: var(--muted);
  font: 400 var(--text-s) var(--mono);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.new-actions {
  /* Über der Fläche von „Neue Session“ (::after): Ein Klick hier startet keine Session. */
  position: relative;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  margin-top: -12px;
}

.new-options,
.new-actions :deep(.arrow) {
  min-height: 26px;
  font-size: var(--text-s);
}

.new-options {
  padding: 3px 10px;
}

@container (max-width: 560px) {
  .new-card {
    min-height: 116px;
  }
}

/* Ohne Claude Code: gedämpft, mit dem Grund als Wort (app-rahmen/32). */
.new-card.unavailable .new-session {
  color: var(--muted);
}

.new-session:disabled {
  cursor: default;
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

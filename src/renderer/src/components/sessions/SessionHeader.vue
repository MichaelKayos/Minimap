<script setup lang="ts">
import { computed } from 'vue'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { usePaneHandle } from '../../composables/use-pane-handle'
import { useSessionOf } from '../../composables/use-session-of'
import {
  hasFailed,
  isStarting,
  startStatusText,
  startTitle,
  subagentCount,
  subagentTooltip
} from '../../sessions/session-facts'
import type { PaneId } from '../../../../shared/pane'
import { originTitle, originWord, statusClass, statusHint } from '../../sessions/status'
import { stopOption, useTerminalsStore } from '../../stores/terminals'
import { useViewStore } from '../../stores/view'
import { useWorktreesStore } from '../../stores/worktrees'
import { sessionWorktree } from '../../sessions/worktree-facts'
import AppIcon from '../frame/AppIcon.vue'
import TicketLink from '../workflow/TicketLink.vue'
import MaximizeButton from '../frame/MaximizeButton.vue'
import PaneMenu from '../frame/PaneMenu.vue'
import ResumeButton from './ResumeButton.vue'
import SplitSessionButton from './SplitSessionButton.vue'

/**
 * Die Kopfzeile eines Feldes mit einer Session (app-rahmen/38, Plan „Kopfzeile
 * eines Feldes“): Titel, darunter Status als Wort, Model, Ort, Subagents und das
 * verknüpfte Ticket; rechts Raster-Popup, Vergrößern, ⋯ (Umbenennen, Beenden,
 * Teilen, Vergrößern, Schließen) und ✕. Unter 330 px stehen Raster-Popup und
 * Vergrößern nur noch im ⋯-Menü.
 */
const props = defineProps<{
  /** Ohne ID: die neue Session, solange sie startet. */
  sessionId?: string | undefined
  sessions: Session[]
  /** In welchem Feld des Hauptbereichs die Kopfzeile steht. */
  pane?: PaneId | undefined
  reading?: boolean
  takeOver?: boolean
}>()
defineEmits<{ 'take-over': [] }>()

const terminals = useTerminalsStore()

const mainView = useViewStore()
const worktrees = useWorktreesStore()
const t = useMessages()
const session = useSessionOf(props)
const handle = usePaneHandle(() => props.pane)
/** Der Aufbau dieser Session; ohne ID der der neuen. */
const build = computed(() =>
  props.sessionId === undefined ? terminals.newSession?.build : terminals.builds.get(props.sessionId)
)
/**
 * Eine neue Session heißt „startet“, bis ihr Terminal das erste Bild zeigt,
 * oder „gescheitert“. Die Kopfzeile wechselt dabei nichts (L2, L5, T7).
 */
const starting = computed(() => props.sessionId === undefined || isStarting(build.value))
const failed = computed(
  () => starting.value && hasFailed(build.value, props.sessionId === undefined && !!terminals.newSession?.failure)
)
const statusText = computed(() =>
  startStatusText(session.value?.status, build.value, {
    starting: starting.value,
    failed: failed.value
  })
)
/** Der gewünschte Name, sonst „Neue Session“, bleibt, bis die Session einen Titel hat. */
const titleText = computed(() => startTitle(session.value, build.value, starting.value))
/** Bis die Session bekannt ist, stehen ihre Knöpfe schon da, ausgegraut. */
const placeholderButtons = computed(() => starting.value && !session.value && !props.reading)
/** Beenden geht, außer in der Leseansicht. */
const stoppable = computed(() => {
  const option = session.value && stopOption(session.value)
  return !!option && !option.blocked && !props.reading
})
const statusTitle = computed(() => statusHint(session.value?.status) ?? t.value.environment.sessionHeader.status)
/**
 * Die Subagents stehen in der Kopfzeile, nicht in einer eigenen Zeile: So
 * ändert das Terminal seine Größe nicht, wenn einer kommt (L4, U5). Namen und
 * Status zeigt der Tooltip, je Zeile einer. Die Leseansicht hat dafür eine
 * eigene Zeile darunter und zeigt die Zahl nur dort.
 */
const agentCount = computed(() => subagentCount(session.value?.subagents))
const agentList = computed(() => subagentTooltip(session.value?.subagents))
const originText = computed(() => originWord(session.value ?? {}))
/** Der Worktree der Session: Name, Zustand als Wort und Branch (worktree-management/08). */
const worktree = computed(() => sessionWorktree(session.value, worktrees.worktrees))
/** Geteilt und dieses Feld hat die Tastatur: Die Kopfzeile ist hervorgehoben. */
const active = computed(() => mainView.isSplit && props.pane !== undefined && mainView.activePane === props.pane)
</script>

<template>
  <header class="bar" :class="[statusClass(session?.status), { 'active-pane': active }]" v-bind="handle">
    <div class="bar-content">
      <div class="identity">
        <h1 class="title" :title="titleText">
          <AppIcon v-if="reading" name="history" />
          <svg v-else class="title-icon" viewBox="0 0 16 16" aria-hidden="true">
            <rect x="2" y="3" width="12" height="10" rx="1.5" />
            <path d="m4.5 6 2 2-2 2m4 0h3" />
          </svg>
          <bdi>{{ titleText }}</bdi>
        </h1>
        <p class="facts">
          <span class="status-word" :class="{ empty: !statusText }" :title="statusTitle">{{ statusText }}</span>
          <template v-if="worktree">
            <span class="fact worktree" :title="t.environment.worktree.label"
              ><AppIcon name="branch" /><bdi>{{ worktree.name }}</bdi></span
            >
            <span v-if="worktree.state" class="fact worktree-state" :title="t.environment.worktree.state">{{
              worktree.state
            }}</span>
            <span v-if="worktree.branch" class="fact worktree-branch" :title="t.environment.worktree.branch">{{
              worktree.branch
            }}</span>
          </template>
          <span v-if="session?.model" class="fact" :title="t.environment.sessionHeader.model">{{ session.model }}</span>
          <span v-if="originText" class="fact" :title="originTitle(session ?? {})">
            {{ originText }}
          </span>
          <span v-if="agentCount && !reading" class="fact subagent-count" :title="agentList">{{ agentCount }}</span>
          <TicketLink :session-id="session?.id" />
        </p>
      </div>
      <div class="actions">
        <button v-if="takeOver" type="button" class="button" @click="$emit('take-over')">
          {{ t.environment.sessionHeader.takeOver }}
        </button>
        <ResumeButton :session="session" />
        <SplitSessionButton v-if="sessionId || placeholderButtons" :pane="pane" :disabled="!sessionId" />
        <MaximizeButton :pane="pane" />
        <!-- Bis die Session bekannt ist, steht ⋯ schon da, ausgegraut. -->
        <button
          v-if="placeholderButtons"
          type="button"
          class="button quiet pane-more"
          disabled
          :aria-label="t.environment.pane.more"
        >
          <AppIcon name="more" />
        </button>
        <PaneMenu
          v-else-if="pane !== undefined || session"
          :pane="pane"
          :session="session"
          :stoppable="stoppable"
          :popup="!!sessionId"
        />
        <button
          v-if="mainView.isSplit"
          type="button"
          class="button close-pane"
          :title="t.environment.sessionHeader.closePane"
          :aria-label="t.environment.sessionHeader.closePane"
          @click="terminals.closePane(pane)"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8" /></svg>
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped>
/* Die Vorschau im Raster nutzt für die Terminalgröße denselben Platzbedarf. */
.bar {
  box-sizing: border-box;
  flex: 0 0 var(--header-height);
  min-width: 0;
  padding: 0 12px;
  overflow: hidden;
  border-bottom: 1px solid var(--line);
  background: var(--sidebar);
  container-type: inline-size;
}

.bar.active-pane {
  background: var(--accent-bg);
  box-shadow: inset 0 2px var(--accent);
}

.bar-content {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
}

.identity,
.title,
.title bdi {
  min-width: 0;
}

.title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: var(--text-l);
  font-weight: 670;
  line-height: 1.3;
}

.title bdi {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.title-icon,
.actions svg {
  flex: none;
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.3;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.facts {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 3px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

.facts > * {
  flex: none;
}

/* Ohne Statuswort beginnt die Zeile mit der nächsten Angabe, ohne „·“ davor. */
.status-word.empty {
  display: none;
}

.status-word.empty + .fact::before {
  content: none;
}

/* Derselbe Punkt wie auf der Kachel (app-rahmen/21, F4). */
.status-word::before {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-inline-end: 5px;
  border-radius: 50%;
  background: currentColor;
  content: '';
  vertical-align: 1px;
}

.fact::before {
  margin-inline-end: 6px;
  color: var(--muted);
  content: '·';
}

/* Das Zeichen sitzt auf der Grundlinie des Namens, wie auf der Kachel. */
.worktree svg {
  display: inline-block;
  width: 12px;
  height: 12px;
  margin-inline-end: 4px;
  vertical-align: -1px;
}

.worktree bdi,
.worktree-branch {
  font-family: var(--mono);
}

/* Der Zustand ist das Wort, auf das es ankommt (Q11). */
.worktree-state {
  color: var(--text);
  font-weight: 600;
}

.worktree-state::before {
  font-weight: 400;
}

.actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
}

.actions .pane-more {
  width: 30px;
  min-height: 30px;
  padding: 0;
  border-color: transparent;
  background: transparent;
}

/* Wie ■ auf der Kachel: Beenden zeigt unter der Maus, dass es etwas beendet (F25). */
.actions .stop:hover:not(:disabled) {
  color: var(--red);
}

.actions :deep(.button) {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 29px;
  padding: 3px 7px;
  font-size: var(--text-s);
  white-space: nowrap;
}

/* Schmale Felder: Model, Ort und Subagents fallen weg; Statuswort und Ticket bleiben immer. */
@container (max-width: 390px) {
  .bar-content {
    gap: 6px;
  }
  .facts {
    overflow: hidden;
  }
  .facts .fact {
    display: none;
  }
}

/* Noch schmaler: Das Raster-Popup steht nur noch im ⋯-Menü (Vorschlag aus dem Clickdummy). */
@container (max-width: 330px) {
  .actions :deep(.split-session),
  .actions :deep(.maximize-pane) {
    display: none;
  }
  .title {
    font-size: var(--text-m);
  }
}

@container (max-width: 245px) {
  .bar-content {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
    align-content: center;
  }
  .identity {
    display: flex;
    align-items: baseline;
    gap: 5px;
  }
  .title {
    flex: 1;
    font-size: var(--text-m);
  }
  .facts {
    margin: 0;
  }
  .actions {
    max-width: 100%;
    padding: 2px;
    overflow: auto hidden;
    scrollbar-width: none;
  }
  .actions :deep(.button) {
    flex-shrink: 0;
    min-height: 24px;
  }
}

/* Im Kontrastmodus von Windows fällt die Füllung weg; der Rand hält den Punkt sichtbar (U25). */
@media (forced-colors: active) {
  .status-word::before {
    border: 1px solid CanvasText;
  }
}
</style>

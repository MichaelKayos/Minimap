<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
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
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorktreesStore } from '../../stores/worktrees'
import { sessionWorktree } from '../../sessions/worktree-facts'
import AppIcon from '../ui/AppIcon.vue'
import TicketLink from '../workflow/TicketLink.vue'
import MaximizeButton from '../frame/MaximizeButton.vue'
import PaneMenu from '../frame/PaneMenu.vue'
import PaneCloseButton from '../frame/PaneCloseButton.vue'
import ResumeButton from './ResumeButton.vue'
import SplitSessionButton from './SplitSessionButton.vue'
import SessionWorktree from './SessionWorktree.vue'
import type { SessionId } from '../../../../shared/brands'

/**
 * Die Kopfzeile eines Feldes mit einer Session (app-rahmen/38, Plan „Kopfzeile
 * eines Feldes“): Titel, darunter Status als Wort, Model, Ort, Subagents und das
 * verknüpfte Ticket; rechts Raster-Popup, Vergrößern, ⋯ (Umbenennen, Beenden,
 * Teilen, Vergrößern, Schließen) und ✕. Unter 330 px stehen Raster-Popup und
 * Vergrößern nur noch im ⋯-Menü.
 */
const props = defineProps<{
  /** Ohne ID: die neue Session, solange sie startet. */
  sessionId?: SessionId | undefined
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
const workflow = useWorkflowStateStore()
const t = useMessages()
const session = useSessionOf(props)
const handle = usePaneHandle(() => props.pane)
const paneMenu = useTemplateRef('paneMenu')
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
/** Im Worktree stehen Worktree und Branch an Stelle des Orts (Clickdummy worktree-management). */
const originText = computed(() => (worktree.value ? '' : originWord(session.value ?? {})))
/** Der Worktree der Session: Name, Zustand als Wort und Branch (worktree-management/08). */
const worktree = computed(() => sessionWorktree(session.value, worktrees.worktrees, workflow.tickets))
/** Ein Worktree, den Git noch nennt, hat eine Ansicht: Der Name führt zu ihr (worktree-management/22). */
const worktreePath = computed(() => {
  const path = session.value?.worktree
  return worktrees.worktrees.some((known) => known.path === path) ? path : undefined
})
/** Geteilt und dieses Feld hat die Tastatur: Die Kopfzeile ist hervorgehoben. */
const active = computed(() => mainView.isSplit && props.pane !== undefined && mainView.activePane === props.pane)
</script>

<template>
  <header
    class="bar"
    :class="[statusClass(session?.status), { 'active-pane': active }]"
    v-bind="handle"
    @contextmenu="paneMenu?.openAt($event)"
  >
    <div class="bar-content">
      <div class="identity">
        <h1 class="title" :title="titleText">
          <AppIcon v-if="reading" name="history" />
          <svg v-else class="line-icon small title-icon" viewBox="0 0 16 16" aria-hidden="true">
            <rect x="2" y="3" width="12" height="10" rx="1.5" />
            <path d="m4.5 6 2 2-2 2m4 0h3" />
          </svg>
          <bdi class="truncate">{{ titleText }}</bdi>
        </h1>
        <p class="facts">
          <span class="status-word" :class="{ empty: !statusText }" :title="statusTitle">{{ statusText }}</span>
          <SessionWorktree v-if="worktree" class="fact" :worktree="worktree" :path="worktreePath" />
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
          class="button quiet square pane-more"
          disabled
          :aria-label="t.environment.pane.more"
        >
          <AppIcon name="more" />
        </button>
        <PaneMenu
          v-else-if="pane !== undefined || session"
          ref="paneMenu"
          :pane="pane"
          :session="session"
          :stoppable="stoppable"
          :popup="!!sessionId"
        />
        <PaneCloseButton :pane="pane" :show-close="mainView.isSplit" @close="terminals.closePane(pane)" />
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
  padding-inline: var(--reading-inline, 12px);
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

/* Die Zeile läuft nie unter die Knöpfe. */
.identity {
  overflow: hidden;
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

/* Wird es eng, kürzt der Worktree, damit das Ticket sichtbar bleibt. */
.facts > .session-worktree {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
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

.actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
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

/* Wie im Clickdummy: Der Branch fällt zuerst weg. */
@container (max-width: 520px) {
  .facts .session-worktree :deep(.worktree-branch) {
    display: none;
  }
}

/*
 * Schmale Felder: Model, Ort, Subagents und der Name des Worktrees fallen weg;
 * Statuswort, Zustand des Worktrees und Ticket bleiben immer.
 */
@container (max-width: 390px) {
  .bar-content {
    gap: 6px;
  }
  .facts {
    overflow: hidden;
  }
  .facts .fact:not(.session-worktree),
  .facts .session-worktree.stateless,
  .facts .session-worktree :deep(.worktree) {
    display: none;
  }
  .facts .session-worktree :deep(.worktree-state)::before {
    content: none;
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

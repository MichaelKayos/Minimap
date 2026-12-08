<script setup lang="ts">
import { computed } from 'vue'
import type { Session } from '../../../shared/session'
import { useMessages } from '../i18n'
import { useSessionOf } from '../session-of'
import type { Half } from '../split-view'
import { isComplete } from '../start-steps'
import { originTitle, originWord, statusClass, statusHint, sessionStatusWord, subagentLabel, subagentName, titleOf } from '../status'
import { stopOption, useTerminalsStore } from '../stores/terminals'
import AppIcon from './AppIcon.vue'
import TicketLink from './workflow/TicketLink.vue'
import RenameButton from './RenameButton.vue'
import ResumeButton from './ResumeButton.vue'
import SplitSessionButton from './SplitSessionButton.vue'

/** Minimap-Bedienelemente für eine geöffnete Session. */
const props = defineProps<{
  /** Ohne ID: die neue Session, solange sie startet. */
  sessionId?: string | undefined
  sessions: Session[]
  /** In welcher Hälfte des Hauptbereichs die Kopfzeile steht. */
  half?: Half
  reading?: boolean
  takeOver?: boolean
}>()
defineEmits<{ 'take-over': [] }>()

const terminals = useTerminalsStore()
const t = useMessages()
const session = useSessionOf(props)
/** Der Aufbau dieser Session; ohne ID der der neuen. */
const build = computed(() => props.sessionId === undefined
  ? terminals.newSession?.build
  : terminals.builds.get(props.sessionId))
/**
 * Eine neue Session heißt „startet“, bis ihr Terminal das erste Bild zeigt,
 * oder „gescheitert“. Die Kopfzeile wechselt dabei nichts (L2, L5, T7).
 */
const starting = computed(() => {
  if (props.sessionId === undefined) return true
  return !!build.value?.fresh && !isComplete(build.value)
})
/** Eine neue Session, bis die Erkennung ihren Status kennt. Kein „–“ dazwischen. */
const fresh = computed(() => starting.value || (!!build.value?.fresh && !session.value?.status))
const failed = computed(() => starting.value &&
  (build.value?.failure !== undefined || (props.sessionId === undefined && !!terminals.newSession?.failure)))
const statusText = computed(() => {
  if (failed.value) return t.value.environment.common.startFailed
  return fresh.value ? t.value.environment.common.starting : sessionStatusWord(session.value?.status)
})
/** Der gewünschte Name, sonst „Neue Session“, bleibt, bis die Session einen Titel hat. */
const titleText = computed(() =>
  session.value?.title ||
  build.value?.name ||
  (build.value?.fresh || starting.value ? t.value.environment.common.newSession : titleOf(session.value)))
/** Bis die Session bekannt ist, stehen ihre Knöpfe schon da, ausgegraut. */
const placeholderButtons = computed(() => starting.value && !session.value && !props.reading)
/** Beenden geht, außer in der Leseansicht. */
const stoppable = computed(() => {
  const option = session.value && stopOption(session.value)
  return !!option && !option.blocked && !props.reading
})
const statusTitle = computed(() => statusHint(session.value?.status) ?? t.value.environment.sessionHeader.status)
const agentCount = computed(() => {
  const count = session.value?.subagents?.length
  if (!count) return ''
  return t.value.environment.sessionHeader.subagentCount(count)
})
/**
 * Die Subagents stehen in der Kopfzeile, nicht in einer eigenen Zeile: So
 * ändert das Terminal seine Größe nicht, wenn einer kommt (L4, U5). Namen und
 * Status zeigt der Tooltip, je Zeile einer. Die Namen stammen vom Model: nur Text.
 */
const agentList = computed(() => session.value?.subagents
  ?.map((subagent) => `${subagentName(subagent)} · ${subagentLabel(subagent.status)}`).join('\n'))
const originText = computed(() => originWord(session.value ?? {}))
const activeHalf = computed(() => !!terminals.splitView.second &&
  terminals.splitView.active === (props.half ?? 'primary'))
</script>

<template>
  <header class="bar" :class="[statusClass(session?.status), { 'active-half': activeHalf }]">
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
          <span
            class="status-word"
            :class="{ empty: !statusText }"
            :title="statusTitle"
          >{{ statusText }}</span>
          <span v-if="session?.model" class="fact" :title="t.environment.sessionHeader.model">{{ session.model }}</span>
          <span v-if="originText" class="fact" :title="originTitle(session ?? {})">
            {{ originText }}
          </span>
          <span v-if="agentCount" class="fact subagent-count" :title="agentList">{{ agentCount }}</span>
          <TicketLink :session-id="session?.id" />
        </p>
      </div>
      <div class="actions">
        <RenameButton v-if="session" :session="session" />
        <template v-else-if="placeholderButtons">
          <button
            type="button"
            class="button quiet rename-placeholder"
            disabled
            :aria-label="t.sessionDialogs.rename.rename"
          >
            <AppIcon name="rename" />
          </button>
          <button type="button" class="button stop" disabled :aria-label="t.environment.sessionHeader.stop">
            <AppIcon name="stop" />
            <span>{{ t.environment.sessionHeader.stop }}</span>
          </button>
        </template>
        <button
          v-if="takeOver"
          type="button"
          class="button"
          @click="$emit('take-over')"
        >
          {{ t.environment.sessionHeader.takeOver }}
        </button>
        <button
          v-if="stoppable"
          type="button"
          class="button stop"
          :title="t.environment.sessionHeader.stop"
          :aria-label="t.environment.sessionHeader.stop"
          :disabled="terminals.pendingStops.has(session!.id)"
          @click="terminals.stop(session!)"
        >
          <AppIcon name="stop" />
          <span>{{ t.environment.sessionHeader.stop }}</span>
        </button>
        <ResumeButton :session="session" />
        <SplitSessionButton v-if="sessionId || placeholderButtons" :disabled="!sessionId" />
        <button
          v-if="terminals.splitView.second"
          type="button"
          class="button close-half"
          :title="t.environment.sessionHeader.closeHalf"
          :aria-label="t.environment.sessionHeader.closeHalf"
          @click="terminals.closeHalf(half ?? 'primary')"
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

.bar.active-half {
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

.actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
}

.rename-placeholder {
  width: 30px;
  min-height: 30px;
  padding: 0;
  border-color: transparent;
  background: transparent;
}

.actions .button:disabled {
  opacity: 0.48;
  cursor: default;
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

@container (max-width: 390px) {
  .bar-content { gap: 6px; }
  .facts { overflow: hidden; }
  .facts .fact { display: none; }
  .actions .stop span { display: none; }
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
  .title { flex: 1; font-size: var(--text-m); }
  .facts { margin: 0; }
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

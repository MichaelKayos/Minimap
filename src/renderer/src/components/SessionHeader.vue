<script setup lang="ts">
import { computed } from 'vue'
import type { Session } from '../../../shared/session'
import { useMessages } from '../i18n'
import type { Half } from '../split-view'
import { isComplete } from '../start-steps'
import { locationWord, statusClass, statusWord } from '../status'
import { stopOption, useTerminalsStore } from '../stores/terminals'
import AppIcon from './AppIcon.vue'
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
const session = computed(() => props.sessions.find(({ id }) => id === props.sessionId))
/** Eine neue Session heißt „startet“, bis ihr Terminal das erste Bild zeigt. */
const starting = computed(() => {
  if (props.sessionId === undefined) return true
  const build = terminals.builds.get(props.sessionId)
  return !!build?.fresh && !isComplete(build)
})
const statusText = computed(() => starting.value ? t.value.environment.common.starting : statusWord(session.value?.status))
const titleText = computed(() =>
  session.value?.title ||
  (props.sessionId === undefined
    ? terminals.newSession?.request?.name || t.value.environment.common.newSession
    : t.value.environment.common.untitled))
const stoppable = computed(() => {
  const option = session.value && stopOption(session.value)
  return !!option && !option.blocked
})
const agentCount = computed(() => {
  const count = session.value?.subagents?.length
  if (!count) return ''
  return t.value.environment.sessionHeader.subagentCount(count)
})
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
          <span class="status-word" :title="t.environment.sessionHeader.status">{{ statusText }}</span>
          <span v-if="session?.model" class="fact" :title="t.environment.sessionHeader.model">{{ session.model }}</span>
          <span class="fact" :title="t.environment.sessionHeader.location">{{ locationWord(session?.location) }}</span>
          <span v-if="agentCount" class="fact">{{ agentCount }}</span>
        </p>
      </div>
      <div class="actions">
        <RenameButton v-if="session" :session="session" />
        <button
          v-if="takeOver"
          type="button"
          class="button"
          @click="$emit('take-over')"
        >
          {{ t.environment.sessionHeader.takeOver }}
        </button>
        <button
          v-if="stoppable && !reading"
          type="button"
          class="button stop"
          :title="t.environment.sessionHeader.stop"
          :aria-label="t.environment.sessionHeader.stop"
          :disabled="terminals.pendingStops.has(session!.id)"
          @click="terminals.stop(session!)"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="4" width="8" height="8" rx="1" /></svg>
          <span>{{ t.environment.sessionHeader.stop }}</span>
        </button>
        <ResumeButton :session="session" />
        <SplitSessionButton v-if="sessionId" />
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
  background: #1c2635;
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
  font-size: 15px;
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
  font-size: 11.5px;
  white-space: nowrap;
}

.facts > * {
  flex: none;
}

.status-word::before {
  display: inline-block;
  width: 6px;
  height: 6px;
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

.actions :deep(.button) {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 29px;
  padding: 3px 7px;
  font-size: 11.5px;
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
  .title { flex: 1; font-size: 13px; }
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
</style>

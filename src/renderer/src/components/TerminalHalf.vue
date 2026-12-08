<script setup lang="ts">
/**
 * Eine Hälfte des Hauptbereichs mit dem Terminal einer Session (EnvironmentView.vue):
 * Kopfzeile, Rahmen mit der Stelle, an die EnvironmentView das Terminal hängt
 * (`stage`), und darüber die Schritte des Aufbaus. Die erste Hälfte zeigt auch die
 * neue Session, deren Start im Terminal der App läuft (`startRequestId`).
 * Lage, Anteil und `hidden` setzt EnvironmentView über `placement` und `placementStyle`.
 */
import { useTemplateRef, type ClassValue } from 'vue'
import type { Failure } from '../../../shared/failure'
import type { Session } from '../../../shared/session'
import type { TerminalSize } from '../../../shared/terminal'
import type { Half } from '../split-view'
import type { Build } from '../start-steps'
import SessionHeader from './SessionHeader.vue'
import StartSteps from './StartSteps.vue'
import StartTerminal from './StartTerminal.vue'

defineProps<{
  sessions: Session[]
  /** Ohne Kopfzeile, solange die erste Hälfte nichts zeigt. */
  headed: boolean
  sessionId: string | undefined
  half?: Half
  placement: ClassValue
  placementStyle: Record<string, string> | undefined
  /** Die Schritte des Aufbaus, solange er läuft oder scheiterte. */
  build: Build | undefined
  /** Name der Übergänge für die Schritte (`steps` oder `steps-switch`). */
  fade: string
  failure?: Failure | undefined
  takesKeys?: boolean
  startRequestId?: number | undefined
}>()
const emit = defineEmits<{ retry: []; confirm: []; key: [event: KeyboardEvent]; ready: [size: TerminalSize] }>()

const stage = useTemplateRef<HTMLElement>('stage')

/** Die Stelle für das Terminal, an die EnvironmentView es hängt. */
defineExpose({ stage })
</script>

<template>
  <div class="fullscreen" :class="placement" :style="placementStyle">
    <SessionHeader
      v-if="headed"
      :session-id="sessionId"
      :sessions="sessions"
      :half="half ?? 'primary'"
    />
    <div class="terminal-frame">
      <div ref="stage" class="stage"></div>
      <!-- Verlangt Claude Code eine Bestätigung, fragt es in diesem Terminal selbst. -->
      <StartTerminal
        v-if="startRequestId !== undefined"
        :key="startRequestId"
        :request-id="startRequestId"
        @ready="(size) => emit('ready', size)"
      />
      <Transition :name="fade">
        <StartSteps
          v-if="build"
          :build="build"
          :failure="failure"
          :takes-keys="takesKeys"
          @retry="emit('retry')"
          @confirm="emit('confirm')"
          @key="(event) => emit('key', event)"
        />
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.terminal-frame {
  position: relative;
  flex: 1;
  min-height: 0;
  display: grid;
  margin: 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  overflow: hidden;
}

.terminal-frame:focus-within {
  border-color: var(--line-hover);
}

.terminal-frame:has(.drop-ready) {
  outline: 2px solid var(--accent);
}

.stage {
  position: relative;
  min-width: 0;
  min-height: 0;
}

/* Die Schritte liegen über dem Terminal und blenden aus, sobald sein Bild steht. */
.terminal-frame > .start-steps {
  grid-area: 1 / 1;
}

.steps-leave-active {
  transition: opacity 120ms ease-out;
}

.steps-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .steps-leave-active {
    transition: none;
  }
}
</style>

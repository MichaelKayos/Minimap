<script setup lang="ts">
/**
 * Das Terminal einer Session in einem Feld (`LayoutPane.vue`): Kopfzeile, Rahmen
 * mit der Stelle, an die EnvironmentView das Terminal hängt (`stage`), und
 * darüber die Schritte des Aufbaus. EnvironmentView zeigt damit auch die neue
 * Session, deren Start im Terminal der App läuft (`startRequestId`); sie hat
 * noch kein Feld. Klassen wie `hidden` und `current` kommen über `placement`.
 */
import { useTemplateRef, type ClassValue } from 'vue'
import type { Failure } from '../../../../shared/failure'
import type { Session } from '../../../../shared/session'
import type { StartScreen } from '../../../../shared/terminal'
import type { PaneId } from '../../../../shared/pane'
import type { Build } from '../../sessions/start-steps'
import SessionHeader from '../sessions/SessionHeader.vue'
import StartSteps from '../sessions/StartSteps.vue'
import SessionReconnect from '../sessions/SessionReconnect.vue'
import StartTerminal from './StartTerminal.vue'
import type { SessionId } from '../../../../shared/brands'

defineProps<{
  sessions: Session[]
  /** Ohne Kopfzeile, solange der Platz nichts zeigt. */
  headed: boolean
  sessionId: SessionId | undefined
  /** Das Feld; die neue Session beim Start hat keins. */
  pane: PaneId | undefined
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
const emit = defineEmits<{
  retry: []
  confirm: []
  anyway: []
  run: []
  cancel: []
  key: [event: KeyboardEvent]
  ready: [screen: StartScreen]
}>()

const stage = useTemplateRef<HTMLElement>('stage')

/** Die Stelle für das Terminal, an die EnvironmentView es hängt. */
defineExpose({ stage })
</script>

<template>
  <div class="fullscreen" :class="placement" :style="placementStyle">
    <SessionHeader v-if="headed" :session-id="sessionId" :sessions="sessions" :pane="pane" />
    <div class="terminal-frame">
      <div ref="stage" class="stage"></div>
      <!-- Verlangt Claude Code eine Bestätigung, fragt es in diesem Terminal selbst. -->
      <StartTerminal
        v-if="startRequestId !== undefined"
        :key="startRequestId"
        :request-id="startRequestId"
        @ready="(screen) => emit('ready', screen)"
      />
      <Transition :name="fade">
        <SessionReconnect v-if="build?.restartBlocked" @retry="emit('retry')" />
        <StartSteps
          v-else-if="build"
          :build="build"
          :failure="failure"
          :takes-keys="takesKeys"
          @retry="emit('retry')"
          @confirm="emit('confirm')"
          @anyway="emit('anyway')"
          @run="emit('run')"
          @cancel="emit('cancel')"
          @key="(event) => emit('key', event)"
        />
      </Transition>
    </div>
  </div>
</template>

<style scoped>
/* Im Feld (LayoutPane.vue) wie beim Start in EnvironmentView.vue: Kopfzeile über dem Rahmen. */
.fullscreen {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.terminal-frame {
  position: relative;
  flex: 1;
  min-height: 0;
  display: grid;
  margin: 8px;
  overflow: hidden;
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

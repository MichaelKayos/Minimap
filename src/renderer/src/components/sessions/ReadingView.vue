<script setup lang="ts">
import { computed } from 'vue'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { handlesEscape } from '../../preview/escape'
import { useTerminalsStore } from '../../stores/terminals'
import { useViewPanesStore } from '../../stores/view-panes'
import { sessionOf } from '../../sessions/session-facts'
import SessionHeader from './SessionHeader.vue'
import SessionFooter from './SessionFooter.vue'
import SubagentStrip from './SubagentStrip.vue'
import ReadingHistory from './ReadingHistory.vue'
import ReadingDock from './ReadingDock.vue'
import type { PaneId } from '../../../../shared/pane'
import { useWindowKey } from '../../composables/use-window-key'
import type { SessionId } from '../../../../shared/brands'

/** Die Leseansicht: der Verlauf einer Session, ohne Eingabe. An deren Stelle steht, warum, und wie es weitergeht. */
const props = withDefaults(
  defineProps<{
    sessionId: SessionId
    sessions: Session[]
    /** In welchem Feld der Verlauf steht. */
    pane?: PaneId | undefined
    active?: boolean
  }>(),
  { pane: undefined, active: true }
)
const emit = defineEmits<{ back: [] }>()

const terminals = useTerminalsStore()
const t = useMessages()
const mainViewPanes = useViewPanesStore()
const session = computed(() => sessionOf(props.sessions, props.sessionId))
const resumeFailure = computed(() => terminals.resumeFailures.get(props.sessionId))

function onKeydown(event: KeyboardEvent): void {
  // Liegt ein Overlay über dieser Ansicht, gehört Esc ihm (`useWindowKey`).
  if (!handlesEscape(event, props.active)) return
  // Ein vergrößertes Feld stellt zuerst die Anordnung wieder her (app-rahmen/42).
  if (mainViewPanes.restore()) {
    event.preventDefault()
    return
  }
  // Esc schließt nie ein Feld (app-rahmen/41): Es führt zurück zum Raster.
  emit('back')
}
useWindowKey(onKeydown)
</script>

<template>
  <div class="reading">
    <SessionHeader :session-id="sessionId" :sessions="sessions" :pane="pane" reading />
    <SubagentStrip :key="`subagents:${sessionId}`" :subagents="session?.subagents" />
    <p v-if="resumeFailure" class="banner failure" role="alert" :data-failure-kind="resumeFailure.kind">
      {{ t.files.reading.resumeFailed(resumeFailure.message) }}
    </p>
    <ReadingHistory :session-id="sessionId" :activity="session?.lastActivity" :session="session" />
    <ReadingDock v-if="session" :key="`dock:${sessionId}`" :session="session" />
    <!-- Dieselbe Fußzeile wie unter dem Terminal; die Subagents stehen hier in eigener Zeile oben. -->
    <SessionFooter :session-id="sessionId" :sessions="sessions" reading />
  </div>
</template>

<style scoped>
/* Gemeinsamer Innenrand für den Kopf, die Subagents, den Verlauf und den Streifen darunter. */
.reading {
  --reading-inline: max(16px, min(3vw, 32px));
  --reading-gutter: 72px;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.banner {
  flex-shrink: 0;
  max-height: 40%;
  margin: 10px var(--reading-inline) 0;
  padding: 10px 12px;
  overflow: auto;
  overflow-wrap: anywhere;
  border: 1px solid var(--red-line);
  border-radius: var(--radius-m);
  background: var(--red-bg);
  color: var(--red);
  font-size: var(--text-s);
  /* Die Meldung von `claude` hat eigene Zeilen. */
  white-space: pre-wrap;
}
</style>

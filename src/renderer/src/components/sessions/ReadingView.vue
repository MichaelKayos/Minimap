<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { useReadingHistory } from '../../composables/use-reading-history'
import { handlesEscape } from '../../preview/escape'
import { canTakeOver as canTakeOverSession, groupHistory, isAtEnd, liveLine } from '../../sessions/reading'
import { useTerminalsStore } from '../../stores/terminals'
import { useViewStore } from '../../stores/view'
import { statusClass } from '../../sessions/status'
import { sessionOf } from '../../sessions/session-facts'
import SessionHeader from './SessionHeader.vue'
import ErrorDetails from '../ui/ErrorDetails.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import SubagentStrip from './SubagentStrip.vue'
import HandoverPanel from './HandoverPanel.vue'
import ReadingRow from './ReadingRow.vue'
import { api } from '../../app/api'
import type { PaneId } from '../../../../shared/pane'
import { useWindowKey } from '../../composables/use-window-key'
import type { SessionId } from '../../../../shared/brands'

/** Die Leseansicht: der Verlauf einer Session, ohne Eingabe. */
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
const mainView = useViewStore()
const session = computed(() => sessionOf(props.sessions, props.sessionId))
const scroller = ref<HTMLElement>()
const { history, failure, rendered } = useReadingHistory(
  { id: () => props.sessionId, activity: () => session.value?.lastActivity },
  scroller,
  { history: (id) => api.sessions.history(id) }
)
const resumeFailure = computed(() => terminals.resumeFailures.get(props.sessionId))
// Übernehmen geht nur aus einem Terminal: Dort lässt sich `/bg` tippen.
const canTakeOver = computed(() => canTakeOverSession(session.value))
// Was die App zu einer Session in einem Terminal oder einer Host-App zu sagen hat.
const handoverShown = computed(() => session.value?.location === 'terminal')
const handover = ref<InstanceType<typeof HandoverPanel>>()
// Folgt der Leser dem Ende? Sonst bietet die Ansicht den Sprung dorthin an.
const atEnd = ref(true)
const onScroll = (): void => {
  if (scroller.value) atEnd.value = isAtEnd(scroller.value)
}
const toEnd = (): void => scroller.value?.scrollTo({ top: scroller.value.scrollHeight })

/** Nach einem Fehler steht nur die Meldung da, nicht der Verlauf von davor. */
const shownRows = computed(() => (failure.value ? [] : groupHistory(history.value ?? [])))
/** Am Ende des Verlaufs, wo man liest: was die Session gerade tut. */
const live = computed(() =>
  liveLine(session.value, !failure.value && !!history.value?.length, t.value.files.reading.answerThere)
)

function onKeydown(event: KeyboardEvent): void {
  // Liegt ein Overlay über dieser Ansicht, gehört Esc ihm (`useWindowKey`).
  if (!handlesEscape(event, props.active)) return
  // Ein vergrößertes Feld stellt zuerst die Anordnung wieder her (app-rahmen/42).
  if (mainView.restore()) {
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
    <SessionHeader
      :session-id="sessionId"
      :sessions="sessions"
      :pane="pane"
      :take-over="canTakeOver"
      reading
      @take-over="handover?.copy()"
    />
    <SubagentStrip :key="sessionId" :subagents="session?.subagents" />
    <HandoverPanel v-if="handoverShown && session" ref="handover" :session="session" />
    <p v-if="resumeFailure" class="banner failure" role="alert" :data-failure-kind="resumeFailure.kind">
      {{ t.files.reading.resumeFailed(resumeFailure.message) }}
    </p>
    <div class="chat-frame">
      <div ref="scroller" class="chat" tabindex="0" :aria-label="t.files.reading.history" @scroll.passive="onScroll">
        <div v-if="failure" class="notice">
          <p>{{ t.files.reading.loadFailed(failure.text) }}</p>
          <ErrorDetails :error="failure" />
        </div>
        <LoadingNotice v-else-if="!history" class="notice" :label="t.files.reading.loading" />
        <p v-else-if="!history.length" class="notice">{{ t.files.reading.empty }}</p>
        <ReadingRow v-for="row in shownRows" :key="row.key" :row="row" :rendered="rendered" />
        <p v-if="live" class="live" :class="statusClass(live.status)">
          <span class="live-word">{{ live.word }}</span>
          <span v-if="live.detail" class="live-detail">{{ live.detail }}</span>
        </p>
      </div>
      <button v-if="!atEnd && history?.length" type="button" class="button to-end" @click="toEnd">
        {{ t.files.reading.toEnd }}
      </button>
    </div>
  </div>
</template>

<style scoped>
/* Gemeinsamer Innenrand für den Kopf, die Subagents, den Hinweis und den Verlauf. */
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

.chat-frame {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.to-end {
  position: absolute;
  right: var(--reading-inline);
  bottom: 12px;
}

/* Die volle Breite: Tabellen und Code nutzen sie, Fließtext hält seine Zeilenlänge. */
.chat {
  /* Die Stelle hält `keepingPlace`; Chromium soll nicht zusätzlich verschieben. */
  overflow-anchor: none;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 8px var(--reading-inline) 56px;
  overflow: auto;
  container-type: inline-size;
}

.notice,
.live {
  flex: none;
  margin: 0;
  overflow-wrap: anywhere;
}

.notice {
  padding-top: 8px;
  color: var(--muted);
}

/* Am Ende: der Status mit Wort und Punkt, in der Farbe des Status (status.css). */
.live {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin-top: 14px;
  padding: 12px 0 0 var(--reading-gutter);
  border-top: 1px solid var(--line);
  font-size: var(--text-s);
}

.live-word {
  color: var(--status-color, var(--text));
  font-weight: 650;
}

.live-word::before {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-inline-end: 6px;
  border-radius: 50%;
  background: currentColor;
  content: '';
  vertical-align: 1px;
}

.live-detail {
  color: var(--muted);
}

/* Schmal, etwa in einer geteilten Hälfte: ohne Einzug. */
@container (max-width: 560px) {
  .live {
    padding-left: 0;
  }
}

@media (forced-colors: active) {
  .live-word::before {
    border: 1px solid CanvasText;
  }
}
</style>

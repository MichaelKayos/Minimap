<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { HistoryEntry, Session } from '../../../../shared/session'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { textsToRender } from '../../sessions/message-markdown'
import { latest } from '../../util/latest'
import { readableError, type ReadableError } from '../../errors/readable-error'
import { handlesEscape } from '../../preview/escape'
import {
  canTakeOver as canTakeOverSession,
  groupHistory,
  isAtEnd,
  mergeRendered,
  topLineIndex
} from '../../sessions/reading'
import { createRenderer } from '../../preview/renderer'
import { useSessionOf } from '../../composables/use-session-of'
import { useTerminalsStore } from '../../stores/terminals'
import { useViewStore } from '../../stores/view'
import { sessionStatusWord, statusClass, statusHint, waitingWord } from '../../sessions/status'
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
const session = useSessionOf(props)
const history = shallowRef<HistoryEntry[]>()
const failure = ref<ReadableError>()
const scroller = ref<HTMLElement>()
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

/** Die erste Zeile des Verlaufs, die oben im Bild steht, mit ihrem Abstand zum Rand. */
function topLine(el: HTMLElement): { index: number; offset: number } | undefined {
  const top = el.getBoundingClientRect().top
  const lines = Array.from(el.children)
  const index = topLineIndex(
    lines.map((line) => line.getBoundingClientRect().bottom),
    top
  )
  return index === undefined ? undefined : { index, offset: lines[index]!.getBoundingClientRect().top - top }
}

/**
 * Wer unten liest, folgt dem Ende. Wer weiter oben liest, behält seine Stelle,
 * auch wenn darüber Nachrichten als Markdown erscheinen und ihre Höhe ändern.
 */
async function keepingPlace(change: () => void): Promise<void> {
  const el = scroller.value
  const atEnd = !el || isAtEnd(el)
  const place = !atEnd && el ? topLine(el) : undefined
  change()
  await nextTick()
  const now = scroller.value
  if (!now) return
  if (atEnd) {
    now.scrollTop = now.scrollHeight
    return
  }
  const line = place && now.children[place.index]
  if (!line) return
  now.scrollTop += line.getBoundingClientRect().top - now.getBoundingClientRect().top - place.offset
}

/**
 * Die Nachrichten als Markdown, je Text das HTML oder `null`, wenn es nicht
 * ging. Bis dahin stehen sie als Klartext da.
 */
const rendered = shallowRef(new Map<string, string | null>())

/** Nach einem Fehler steht nur die Meldung da, nicht der Verlauf von davor. */
const shownRows = computed(() => (failure.value ? [] : groupHistory(history.value ?? [])))
/**
 * Am Ende des Verlaufs, wo man liest: was die Session gerade tut. Bei *braucht
 * dich* dazu, worauf sie wartet. Beendete brauchen das nicht.
 */
const live = computed(() => {
  const status = session.value?.status
  if (!status || status === 'ended' || failure.value || !history.value?.length) return undefined
  const waiting = waitingWord(session.value)
  const detail = waiting
    ? `${waiting.charAt(0).toUpperCase()}${waiting.slice(1)}. ${t.value.files.reading.answerThere}`
    : statusHint(status)
  return { status, word: sessionStatusWord(status), detail }
})
/**
 * Die Texte, die in der aktuellen Sprache dargestellt sind oder dabei
 * scheiterten. Die Darstellung fügt eigenen Text ein (etwa „Bild:“): Nach dem
 * Umschalten kommen alle noch einmal dran, das alte HTML bleibt bis dahin stehen.
 */
let current = new Set<string>()
/**
 * So viele Nachrichten stellt der Arbeits-Thread auf einmal dar. Wenige: Läuft
 * ein Auftrag in die Zeitgrenze, bleiben nur sie Klartext.
 */
const BATCH_SIZE = 5
let rendering = false
const renderer = createRenderer((job, result) => {
  rendering = false
  if (job.kind !== 'markdowns') return
  const shown = new Set(history.value?.flatMap((entry) => (entry.kind === 'message' ? [entry.text] : [])))
  const merged = mergeRendered({
    before: { rendered: rendered.value, current },
    shown,
    texts: job.texts,
    htmls: result.htmls,
    jobLanguage: job.uiLanguage,
    language: currentLanguage()
  })
  current = merged.current
  void keepingPlace(() => (rendered.value = merged.rendered))
  renderMore()
})
// Immer nur ein Auftrag zugleich: So stellt ein Live-Update nichts doppelt dar.
function renderMore(): void {
  if (rendering || !history.value) return
  const texts = textsToRender(history.value, current, BATCH_SIZE)
  if (!texts.length) return
  rendering = true
  renderer.render({ kind: 'markdowns', texts, uiLanguage: currentLanguage() })
}
watch(currentLanguage, () => {
  current = new Set()
  renderMore()
})

const nextRequest = latest()
async function load(): Promise<void> {
  const isLatest = nextRequest()
  try {
    const entries = await api.sessions.history(props.sessionId)
    // Eine spätere Abfrage ist neuer.
    if (!isLatest()) return
    await keepingPlace(() => {
      history.value = entries
      failure.value = undefined
    })
    renderMore()
  } catch (error) {
    if (isLatest()) failure.value = readableError(error)
  }
}

// Das Transkript ändert sich mit der Aktivität der Session.
watch([() => props.sessionId, () => session.value?.lastActivity], load, { immediate: true })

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
onUnmounted(() => renderer.close())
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

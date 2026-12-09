<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { HistoryEntry, Session } from '../../../shared/session'
import { currentLanguage, useMessages } from '../i18n'
import { textsToRender } from '../message-markdown'
import { latest } from '../latest'
import { readableError, type ReadableError } from '../readable-error'
import { handlesEscape, leaveKind } from '../preview/escape'
import {
  canTakeOver as canTakeOverSession,
  groupHistory,
  isAtEnd,
  mergeRendered,
  toolSummary,
  topLineIndex
} from '../preview/reading'
import { createRenderer } from '../preview/renderer'
import { useSessionOf } from '../session-of'
import { useTerminalsStore } from '../stores/terminals'
import { useDialogsStore } from '../stores/dialogs'
import { useDragStore } from '../stores/drag'
import { sessionStatusWord, statusClass, statusHint, waitingWord } from '../status'
import MarkdownView from './MarkdownView.vue'
import SessionHeader from './SessionHeader.vue'
import ErrorDetails from './ErrorDetails.vue'
import LoadingNotice from './LoadingNotice.vue'
import SubagentStrip from './SubagentStrip.vue'
import HandoverPanel from './HandoverPanel.vue'
import { api } from '../app/api'

/** Die Leseansicht: der Verlauf einer Session, ohne Eingabe. */
const props = withDefaults(
  defineProps<{
    sessionId: string
    sessions: Session[]
    /** In welcher Hälfte der Verlauf steht. */
    secondary?: boolean
    split?: boolean
    active?: boolean
  }>(),
  { secondary: false, split: false, active: true }
)
const emit = defineEmits<{ back: []; close: [] }>()

const terminals = useTerminalsStore()

const dialogs = useDialogsStore()

const drag = useDragStore()
const t = useMessages()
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
  const index = topLineIndex(lines.map((line) => line.getBoundingClientRect().bottom), top)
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

type MessageEntry = Extract<HistoryEntry, { kind: 'message' }>
/** Das HTML einer Nachricht; fehlt es, steht sie als Klartext da. */
const htmlOf = (entry: MessageEntry): string | null | undefined => rendered.value.get(entry.text)
const authorOf = (entry: MessageEntry): string => (entry.role === 'user' ? t.value.files.reading.you : t.value.files.reading.claude)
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
const half = computed(() => (props.secondary ? 'secondary' : 'primary'))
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
  const shown = new Set(
    history.value?.flatMap((entry) => (entry.kind === 'message' ? [entry.text] : []))
  )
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
  // Liegt ein Dialog über dieser Ansicht, gehört Esc ihm.
  const blocked = () =>
    dialogs.dialogOpen ||
    drag.pickerOpen ||
    dialogs.searchOpen ||
    !!dialogs.renameId ||
    !!document.querySelector('dialog:modal')
  if (!handlesEscape(event, props.active, blocked)) return
  if (leaveKind(props.split || props.secondary) === 'close') emit('close')
  else emit('back')
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  renderer.close()
})
</script>

<template>
  <div class="reading">
    <SessionHeader
      :session-id="sessionId"
      :sessions="sessions"
      :half="half"
      :take-over="canTakeOver"
      reading
      @take-over="handover?.copy()"
    />
    <SubagentStrip :subagents="session?.subagents" />
    <HandoverPanel v-if="handoverShown && session" ref="handover" :session="session" />
    <p v-if="resumeFailure" class="banner failure" role="alert">
      {{ t.files.reading.resumeFailed(resumeFailure) }}
    </p>
    <div class="chat-frame">
      <div ref="scroller" class="chat" tabindex="0" :aria-label="t.files.reading.history" @scroll.passive="onScroll">
        <div v-if="failure" class="notice">
          <p>{{ t.files.reading.loadFailed(failure.text) }}</p>
          <ErrorDetails :error="failure" />
        </div>
        <LoadingNotice v-else-if="!history" class="notice" :label="t.files.reading.loading" />
        <p v-else-if="!history.length" class="notice">{{ t.files.reading.empty }}</p>
        <template v-for="row in shownRows" :key="row.key">
          <div
            v-if="row.kind === 'message'"
            class="message"
            :class="[row.entry.role, { plain: !htmlOf(row.entry) }]"
          >
            <span class="author">{{ authorOf(row.entry) }}</span>
            <MarkdownView v-if="htmlOf(row.entry)" class="message-body" :html="htmlOf(row.entry)!" line-numbers />
            <p v-else class="message-body plain">{{ row.entry.text }}</p>
          </div>
          <p v-else class="tool" :title="row.tools.map(({ name, count }) => `${name} ×${count}`).join('\n')">
            <span class="tool-count">{{ t.files.reading.tools(row.count) }}</span>{{ ' ' }}
            <span class="tool-names">{{ toolSummary(row.tools) }}</span>{{ ' ' }}
            <span v-if="row.subagents" class="tool-sub">{{ t.files.reading.toolsSubagents(row.subagents) }}</span>
          </p>
        </template>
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
/* Ein linker Rand für Kopf, Zeilen und Verlauf: Alles beginnt an derselben Kante. */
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
.message,
.tool,
.live {
  flex: none;
  margin: 0;
  overflow-wrap: anywhere;
}

.notice {
  padding-top: 8px;
  color: var(--muted);
}

/* Wer spricht, steht in einer schmalen Spalte links; der Text beginnt an einer Kante. */
.message {
  display: grid;
  grid-template-columns: var(--reading-gutter) minmax(0, 1fr);
  align-items: start;
  padding: 10px 0;
}

.author {
  /* Auf Höhe der ersten Textzeile, auch wenn die Nachricht mit einer Tabelle beginnt. */
  padding-top: 3px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 650;
}

/* Deine Prompts sind die Wegmarken: eine Runde beginnt mit Abstand, Linie und eigener Fläche. Keine Sprechblase. */
.message.user {
  margin-top: 14px;
  padding-top: 20px;
  border-top: 1px solid var(--line);
}

.message.user:first-child {
  margin-top: 0;
  padding-top: 10px;
  border-top: 0;
}

.message.user .author {
  padding-top: 12px;
  color: var(--text);
}

.message.user .message-body {
  justify-self: start;
  max-width: 100%;
  padding: 8px 12px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  background: var(--surface);
  color: var(--text);
}

.message-body.plain {
  margin: 0;
  white-space: pre-wrap;
}

.message-body :deep(> :first-child) {
  margin-top: 0;
}

.message-body :deep(> :last-child) {
  margin-bottom: 0;
}

/* Fließtext bleibt lesbar lang; Tabellen, Code und Bilder dürfen die Breite nehmen. */
.message-body :deep(> p),
.message-body :deep(> ul),
.message-body :deep(> ol),
.message-body :deep(> blockquote),
.message-body :deep(> h1),
.message-body :deep(> h2),
.message-body :deep(> h3),
.message-body :deep(> h4),
.message-body.plain {
  max-width: 92ch;
  text-wrap: pretty;
}

.message-body :deep(a) {
  color: var(--accent);
}

.message-body :deep(pre) {
  border: 1px solid var(--line);
}

/* Eingeklappt: eine Zeile für alle Aufrufe zwischen zwei Nachrichten, eingerückt wie der Text. */
.tool {
  display: flex;
  gap: 8px;
  max-width: 100%;
  padding: 4px 0 4px var(--reading-gutter);
  overflow: hidden;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

.tool-count {
  flex: none;
  font-weight: 600;
}

.tool-names {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tool-sub {
  flex: none;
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

/* Schmal, etwa in einer geteilten Hälfte: der Name über dem Text statt daneben. */
@container (max-width: 560px) {
  .message {
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
  }

  .author,
  .message.user .author {
    padding-top: 0;
  }

  .tool,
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

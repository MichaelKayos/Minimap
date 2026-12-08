<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { HistoryEntry, Session } from '../../../shared/session'
import { currentLanguage, useMessages } from '../i18n'
import { textsToRender } from '../message-markdown'
import { readableError, type ReadableError } from '../readable-error'
import { createRenderer } from '../preview/renderer'
import { useSessionOf } from '../session-of'
import { useTerminalsStore } from '../stores/terminals'
import MarkdownView from './MarkdownView.vue'
import SessionHeader from './SessionHeader.vue'
import ErrorDetails from './ErrorDetails.vue'
import LoadingNotice from './LoadingNotice.vue'
import SubagentList from './SubagentList.vue'
import TakeOverHint from './TakeOverHint.vue'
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
const t = useMessages()
const session = useSessionOf(props)
const history = shallowRef<HistoryEntry[]>()
const failure = ref<ReadableError>()
const scroller = ref<HTMLElement>()
const resumeFailure = computed(() => terminals.resumeFailures.get(props.sessionId))
// Übernehmen geht nur aus einem Terminal: Dort lässt sich `/bg` tippen.
const hostApp = computed(() => session.value?.hostApp)
const canTakeOver = computed(() => session.value?.location === 'terminal' && !hostApp.value)
const hintOpen = ref(false)
// Läuft die Session nicht mehr im Terminal, ist der Hinweis überholt.
watch([() => props.sessionId, canTakeOver], () => (hintOpen.value = false))

/** Die erste Zeile des Verlaufs, die oben im Bild steht, mit ihrem Abstand zum Rand. */
function topLine(el: HTMLElement): { index: number; offset: number } | undefined {
  const top = el.getBoundingClientRect().top
  const lines = Array.from(el.children)
  // Ein schmaler Rest der vorigen Nachricht oberhalb der Lesezeile soll nicht
  // die Position bestimmen, wenn sich gerade diese Nachricht noch umformt.
  const index = lines.findIndex((line) => line.getBoundingClientRect().bottom > top + 16)
  return index < 0 ? undefined : { index, offset: lines[index]!.getBoundingClientRect().top - top }
}

/**
 * Wer unten liest, folgt dem Ende. Wer weiter oben liest, behält seine Stelle,
 * auch wenn darüber Nachrichten als Markdown erscheinen und ihre Höhe ändern.
 */
async function keepingPlace(change: () => void): Promise<void> {
  const el = scroller.value
  const atEnd = !el || el.scrollHeight - el.scrollTop - el.clientHeight < 40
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
type ToolEntry = Extract<HistoryEntry, { kind: 'tool' }>
/** Das HTML einer Nachricht; fehlt es, steht sie als Klartext da. */
const htmlOf = (entry: MessageEntry): string | null | undefined => rendered.value.get(entry.text)
const authorOf = (entry: MessageEntry): string => (entry.role === 'user' ? t.value.files.reading.you : t.value.files.reading.claude)
const toolLabelOf = (entry: ToolEntry): string => (entry.subagent ? t.value.files.reading.subagent : t.value.files.reading.tool)
/** Nach einem Fehler steht nur die Meldung da, nicht der Verlauf von davor. */
const shownHistory = computed(() => (failure.value ? [] : (history.value ?? [])))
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
  // Nur was die Session noch zeigt: Sonst wüchse die Ablage mit jedem Wechsel.
  const shown = new Set(
    history.value?.flatMap((entry) => (entry.kind === 'message' ? [entry.text] : []))
  )
  const next = new Map([...rendered.value].filter(([text]) => shown.has(text)))
  current = new Set([...current].filter((text) => shown.has(text)))
  // Ein Auftrag von vor dem Umschalten: besser als Klartext, aber nicht fertig.
  const upToDate = job.uiLanguage === currentLanguage()
  job.texts.forEach((text, index) => {
    const html = result.htmls?.[index] ?? null
    if (upToDate || html !== null || !next.has(text)) next.set(text, html)
    if (upToDate) current.add(text)
  })
  void keepingPlace(() => (rendered.value = next))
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

let requested = 0
async function load(): Promise<void> {
  const thisRequest = ++requested
  try {
    const entries = await api.sessions.history(props.sessionId)
    // Eine spätere Abfrage ist neuer.
    if (thisRequest !== requested) return
    await keepingPlace(() => {
      history.value = entries
      failure.value = undefined
    })
    renderMore()
  } catch (error) {
    if (thisRequest === requested) failure.value = readableError(error)
  }
}

// Das Transkript ändert sich mit der Aktivität der Session.
watch([() => props.sessionId, () => session.value?.lastActivity], load, { immediate: true })

function onKeydown(event: KeyboardEvent): void {
  // Liegt ein Dialog über dieser Ansicht, gehört Esc ihm.
  if (event.key !== 'Escape' || event.defaultPrevented) return
  if (terminals.dialogOpen || terminals.pickerOpen || terminals.searchOpen ||
      terminals.renameId || hintOpen.value || !props.active) return
  if (props.split || props.secondary) emit('close')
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
      @take-over="hintOpen = true"
    />
    <SubagentList row :subagents="session?.subagents" />
    <p v-if="hostApp" class="banner">
      {{ t.files.reading.hostApp(hostApp) }} <code>/bg</code>{{ t.files.reading.hostAppAfter }}
    </p>
    <p v-else-if="canTakeOver" class="banner">
      {{ t.files.reading.terminal }} <code>/bg</code>{{ t.files.reading.terminalAfter }}
    </p>
    <p v-if="resumeFailure" class="banner failure" role="alert">
      {{ t.files.reading.resumeFailed(resumeFailure) }}
    </p>
    <div ref="scroller" class="chat" tabindex="0" :aria-label="t.files.reading.history">
      <div v-if="failure" class="notice">
        <p>{{ t.files.reading.loadFailed(failure.text) }}</p>
        <ErrorDetails :error="failure" />
      </div>
      <LoadingNotice v-else-if="!history" class="notice" :label="t.files.reading.loading" />
      <p v-else-if="!history.length" class="notice">{{ t.files.reading.empty }}</p>
      <template v-for="(entry, index) in shownHistory" :key="index">
        <div v-if="entry.kind === 'message'" class="message" :class="[entry.role, { plain: !htmlOf(entry) }]">
          <span class="author">{{ authorOf(entry) }}</span>
          <MarkdownView v-if="htmlOf(entry)" class="message-body" :html="htmlOf(entry)!" line-numbers />
          <p v-else class="message-body plain">{{ entry.text }}</p>
        </div>
        <p v-else class="tool" :class="{ subagent: entry.subagent }">
          {{ toolLabelOf(entry) }}: {{ entry.name }}
        </p>
      </template>
    </div>
    <TakeOverHint v-if="hintOpen" @cancel="hintOpen = false" />
  </div>
</template>

<style scoped>
.reading {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.banner {
  flex-shrink: 0;
  max-height: 40%;
  margin: 15px 16px 0;
  padding: 10px 12px;
  overflow: auto;
  overflow-wrap: anywhere;
  border: 1px solid var(--amber-line);
  border-radius: var(--radius-m);
  background: var(--amber-bg);
  color: var(--amber);
  font-size: var(--text-s);
}

/* Die Meldung von `claude` hat eigene Zeilen. */
.failure {
  border-color: var(--red-line);
  background: var(--red-bg);
  color: var(--red);
  white-space: pre-wrap;
}

.chat {
  /* Die Stelle hält `keepingPlace`; Chromium soll nicht zusätzlich verschieben. */
  overflow-anchor: none;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 15px max(16px, min(4vw, 40px)) 25px;
  overflow: auto;
}

.notice,
.message,
.tool {
  margin: 0;
  overflow-wrap: anywhere;
}

.notice {
  color: var(--muted);
}

.message {
  width: min(100%, 70ch);
  padding: 16px 0;
  border-bottom: 1px solid var(--line);
}

.author {
  display: block;
  margin-bottom: 5px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 650;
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

.message-body :deep(a) {
  color: var(--accent);
}

.message-body :deep(pre) {
  border: 1px solid var(--line);
}

/* Eingeklappt: nur der Name, in einer Zeile. */
.tool {
  align-self: flex-start;
  max-width: 100%;
  padding: 7px 0;
  overflow: hidden;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
  text-overflow: ellipsis;
}

</style>

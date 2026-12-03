<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { hostAppPhrases, type HistoryEntry, type Session } from '../../../shared/session'
import { textsToRender } from '../message-markdown'
import { createRenderer } from '../preview/renderer'
import { locationWord, statusClass, statusWord } from '../status'
import { useTerminalsStore } from '../stores/terminals'
import MarkdownView from './MarkdownView.vue'
import ResumeButton from './ResumeButton.vue'
import TakeOverHint from './TakeOverHint.vue'

/** Die Leseansicht: der Verlauf einer Session, ohne Eingabe. */
const props = withDefaults(
  defineProps<{
    sessionId: string
    sessions: Session[]
    /** Die zweite Hälfte der geteilten Ansicht: Esc und ✕ schließen nur sie. */
    secondary?: boolean
  }>(),
  { secondary: false }
)
const emit = defineEmits<{ back: []; close: [] }>()

const terminals = useTerminalsStore()
const session = computed(() => props.sessions.find(({ id }) => id === props.sessionId))
const history = shallowRef<HistoryEntry[]>()
const failure = ref('')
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
  const index = lines.findIndex((line) => line.getBoundingClientRect().bottom > top)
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
  job.texts.forEach((text, index) => next.set(text, result.htmls?.[index] ?? null))
  void keepingPlace(() => (rendered.value = next))
  renderMore()
})
// Immer nur ein Auftrag zugleich: So stellt ein Live-Update nichts doppelt dar.
function renderMore(): void {
  if (rendering || !history.value) return
  const texts = textsToRender(history.value, rendered.value, BATCH_SIZE)
  if (!texts.length) return
  rendering = true
  renderer.render({ kind: 'markdowns', texts })
}

let requested = 0
async function load(): Promise<void> {
  const thisRequest = ++requested
  try {
    const entries = await window.minimap.history(props.sessionId)
    // Eine spätere Abfrage ist neuer.
    if (thisRequest !== requested) return
    await keepingPlace(() => {
      history.value = entries
      failure.value = ''
    })
    renderMore()
  } catch (error) {
    if (thisRequest === requested) failure.value = String(error)
  }
}

// Das Transkript ändert sich mit der Aktivität der Session.
watch(() => [props.sessionId, session.value?.lastActivity], load, { immediate: true })

function onKeydown(event: KeyboardEvent): void {
  // Liegt ein Dialog über dieser Ansicht, gehört Esc ihm.
  if (event.key !== 'Escape' || event.defaultPrevented) return
  if (terminals.dialogOpen || terminals.pickerOpen || hintOpen.value) return
  // Nur die aktive Hälfte reagiert.
  if (props.secondary) {
    if (terminals.splitView.active === 'secondary') emit('close')
  } else if (!terminals.splitView.second || terminals.splitView.active === 'primary') emit('back')
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  renderer.close()
})
</script>

<template>
  <div class="reading" :class="statusClass(session?.status)">
    <header class="bar">
      <button type="button" class="button back" title="Zurück zum Raster" @click="emit('back')">
        ◀ Raster
      </button>
      <h1 class="title" :title="session?.title">{{ session?.title ?? '–' }}</h1>
      <span class="status-word" title="Status">{{ statusWord(session?.status) }}</span>
      <span class="fact" title="Ort">{{ locationWord(session?.location) }}</span>
      <div class="actions">
        <button v-if="canTakeOver" type="button" class="button" @click="hintOpen = true">
          Übernehmen
        </button>
        <ResumeButton :session="session" />
        <button
          v-if="secondary"
          type="button"
          class="button close-half"
          title="Diese Hälfte schließen"
          aria-label="Diese Hälfte schließen"
          @click="emit('close')"
        >
          ✕
        </button>
      </div>
    </header>
    <p v-if="hostApp" class="banner">
      Läuft {{ hostAppPhrases[hostApp] }}. Kein „Übernehmen“: Das geht nur aus einem Terminal mit
      <code>/bg</code>. Du kannst hier mitlesen und die Session fortsetzen, sobald sie beendet ist.
    </p>
    <p v-if="resumeFailure" class="banner failure" role="alert">
      Fortsetzen nicht möglich: {{ resumeFailure }}
    </p>
    <div ref="scroller" class="chat" tabindex="0" aria-label="Verlauf">
      <p v-if="failure" class="notice">Der Verlauf ließ sich nicht laden: {{ failure }}</p>
      <p v-else-if="!history" class="notice">Verlauf wird geladen …</p>
      <p v-else-if="!history.length" class="notice">Noch keine Nachrichten.</p>
      <template v-else>
        <template v-for="(entry, index) in history" :key="index">
          <template v-if="entry.kind === 'message'">
            <MarkdownView
              v-if="rendered.get(entry.text)"
              class="message"
              :class="entry.role"
              :html="rendered.get(entry.text)!"
              line-numbers
            />
            <p v-else class="message plain" :class="entry.role">
              {{ entry.text }}
            </p>
          </template>
          <p v-else class="tool" :class="{ subagent: entry.subagent }">
            {{ entry.subagent ? 'Subagent' : 'Werkzeug' }}: {{ entry.name }}
          </p>
        </template>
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

.bar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 14px;
  height: var(--header-height);
  box-sizing: border-box;
  padding: 0 12px;
  overflow: hidden;
  white-space: nowrap;
  background: color-mix(in srgb, var(--status-color, #252526) 12%, #252526);
  border-top: 4px solid var(--status-color, #3c3c3c);
}

.back,
.status-word {
  flex-shrink: 0;
}

.title {
  min-width: 0;
  max-width: 40ch;
  margin: 0;
  overflow: hidden;
  font-size: 14px;
  text-overflow: ellipsis;
}

.fact {
  color: #9d9d9d;
  font-size: 12px;
}

.actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.banner {
  flex-shrink: 0;
  max-height: 40%;
  margin: 0;
  padding: 10px 16px;
  overflow: auto;
  overflow-wrap: anywhere;
  border-bottom: 1px solid #3c3c3c;
}

/* Die Meldung von `claude` hat eigene Zeilen. */
.failure {
  white-space: pre-wrap;
}

.chat {
  /* Die Stelle hält `keepingPlace`; Chromium soll nicht zusätzlich verschieben. */
  overflow-anchor: none;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  padding: 16px;
  overflow: auto;
}

.notice,
.message,
.tool {
  margin: 0;
  overflow-wrap: anywhere;
}

.notice {
  color: #9d9d9d;
}

.message {
  max-width: 80ch;
  padding: 8px 12px;
  border-radius: 6px;
}

/* Klartext, solange das Markdown noch aussteht oder nicht ging. */
.message.plain {
  white-space: pre-wrap;
}

/* Kein Rand über der ersten und unter der letzten Zeile der Blase. */
.message :deep(> :first-child) {
  margin-top: 0;
}

.message :deep(> :last-child) {
  margin-bottom: 0;
}

.message.user {
  align-self: flex-end;
  background: #264f78;
}

.message.assistant {
  align-self: flex-start;
  background: #2d2d2d;
}

/* Eingeklappt: nur der Name, in einer Zeile. */
.tool {
  align-self: flex-start;
  max-width: 80ch;
  overflow: hidden;
  color: #9d9d9d;
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.tool::before {
  content: '▸ ';
}
</style>

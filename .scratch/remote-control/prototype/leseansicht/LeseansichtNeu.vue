<script setup lang="ts">
/**
 * Die Leseansicht einer Session, in die Minimap nicht schreibt. Oben der gewohnte Kopf, dann der Verlauf mit offener
 * Anfrage, unten an der Stelle des Eingabefelds: warum man nur liest und die Wege von hier aus.
 */
import { computed, ref, useTemplateRef } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import { Lock } from '@lucide/vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import ReadingRow from '@src/renderer/src/components/sessions/ReadingRow.vue'
import SessionFooter from '@src/renderer/src/components/sessions/SessionFooter.vue'
import SessionHeader from '@src/renderer/src/components/sessions/SessionHeader.vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { useReadingHistory } from '@src/renderer/src/composables/use-reading-history'
import { canTakeOver, groupHistory, isAtEnd } from '@src/renderer/src/sessions/reading'
import { sessionStatusWord } from '@src/renderer/src/sessions/status'
import type { Session } from '@src/shared/session'
import Anfrage from '../ausbau/Anfrage.vue'
import FortsetzenDialog from './FortsetzenDialog.vue'
import Werkzeuge from './Werkzeuge.vue'
import { historyOf, longHistory, requestOf } from './daten'

const props = defineProps<{ session: Session }>()
const emit = defineEmits<{ start: [prompt: string, options: Record<string, unknown>]; resume: [] }>()
const { load, record } = useClickdummy()
const t = useMessages()
const scroller = ref<HTMLElement>()
const { history, rendered } = useReadingHistory(
  { id: () => props.session.id, activity: () => props.session.lastActivity },
  scroller,
  { history: (id) => Promise.resolve(load ? longHistory(id) : historyOf(id)) }
)
const rows = computed(() => groupHistory(history.value ?? []))
const request = requestOf(props.session.id)
const ended = computed(() => props.session.status === 'ended')
const takesOver = computed(() => canTakeOver(props.session))
const place = computed(() => {
  if (ended.value) {
    const word = sessionStatusWord('ended')
    return word.charAt(0).toUpperCase() + word.slice(1)
  }
  return t.value.files.reading.place[props.session.hostApp ?? 'terminal']
})
const atEnd = ref(true)
const onScroll = (): void => {
  if (scroller.value) atEnd.value = isAtEnd(scroller.value)
}
const toEnd = (): void => scroller.value?.scrollTo({ top: scroller.value.scrollHeight })
const copied = ref(false)
function takeOver(): void {
  record({ channel: 'clipboard.writeText', payload: '/bg' })
  copied.value = true
}
const dialog = ref(false)
const opener = useTemplateRef<HTMLButtonElement>('opener')
function close(): void {
  dialog.value = false
  opener.value?.focus()
}
function start(prompt: string, options: Record<string, unknown>): void {
  dialog.value = false
  emit('start', prompt, options)
}
</script>

<template>
  <div class="reading">
    <SessionHeader :session-id="session.id" :sessions="[session]" reading />
    <div class="frame">
      <div ref="scroller" class="history" tabindex="0" :aria-label="t.files.reading.history" @scroll.passive="onScroll">
        <template v-for="row in rows" :key="row.key">
          <Werkzeuge v-if="row.kind === 'tools'" :row="row" />
          <ReadingRow v-else :row="row" :rendered="rendered" />
        </template>
        <Anfrage v-if="request" class="open" :request="request" model-value="" locked elsewhere />
      </div>
      <button v-if="!atEnd" type="button" class="button to-end" @click="toEnd">
        <AppIcon name="down" />{{ t.files.reading.toEnd }}
      </button>
    </div>
    <section class="dock" :aria-label="t.nativeOptions.profiles['read-only']">
      <Lock :size="16" aria-hidden="true" />
      <p>
        <b>{{ t.nativeOptions.profiles['read-only'] }}</b
        ><span v-if="copied" role="status"><code>/bg</code> {{ t.files.reading.copied }}</span
        ><span v-else>{{ place }}</span>
      </p>
      <div class="ways">
        <button v-if="takesOver" type="button" class="button" @click="takeOver">
          {{ t.environment.sessionHeader.takeOver }}
        </button>
        <button ref="opener" type="button" class="button" :class="{ primary: !ended }" @click="dialog = true">
          {{ t.nativeContinuation.action }}
        </button>
        <button v-if="ended" type="button" class="button primary" @click="emit('resume')">
          <AppIcon name="play" />{{ t.sessionDialogs.resume.resume }}
        </button>
      </div>
    </section>
    <SessionFooter :session-id="session.id" :sessions="[session]" reading />
    <FortsetzenDialog v-if="dialog" :session="session" @close="close" @start="start" />
  </div>
</template>

<style scoped>
.reading {
  --reading-inline: max(16px, min(3vw, 32px));
  --reading-gutter: 72px;
  container: reading / inline-size;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* „Fortsetzen“ steht unten bei den anderen Wegen; beim Bau fällt es im Kopf der Leseansicht weg. */
.reading :deep(.resume) {
  display: none;
}

.frame {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.history {
  container-type: inline-size;
  flex: 1;
  min-height: 0;
  padding: 8px var(--reading-inline) 32px;
  overflow: auto;
  overflow-anchor: none;
}

.history :deep(.message-body > :first-child) {
  margin-top: 0;
}

.history :deep(.message-body > :last-child) {
  margin-bottom: 0;
}

/* Deine Nachrichten sind die Wegmarken im Verlauf. */
.history :deep(.message.user .message-body) {
  justify-self: start;
  max-width: 100%;
  padding: 8px 12px;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.open {
  max-width: 640px;
  margin-left: var(--reading-gutter);
}

.to-end {
  position: absolute;
  right: var(--reading-inline);
  bottom: 12px;
}

.dock {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  padding: 10px var(--reading-inline);
  background: var(--sidebar);
  border-top: 1px solid var(--line);
}

.dock p {
  flex: 1 1 150px;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-m);
  line-height: 1.35;
}

.dock b {
  display: block;
  color: var(--text);
}

.dock code {
  color: var(--accent);
}

.ways {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.ways :deep(.ui-icon) {
  width: 16px;
  height: 16px;
}

@container (max-width: 560px) {
  .open {
    margin-left: 0;
  }
}

@container reading (max-width: 460px) {
  .ways {
    width: 100%;
  }

  .ways .button {
    flex: 1 0 auto;
  }
}
</style>

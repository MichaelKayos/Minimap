<script setup lang="ts">
/**
 * Die Zeile über der Liste zum letzten Auftrag des Prototyps (design-studio/17,
 * Q10, N5, Clickdummy C07, C12): ID, Zustand als Wort und was jetzt geht.
 * „Wartet“ hervorgehoben mit „Zurückhalten“; „Zurückgehalten“ mit „Verwerfen“
 * und „Senden“; an einer beendeten Session „Verwerfen“ und „Fortsetzen und senden“.
 * Die ID klappt das Auftragsdetail auf (design-studio/18): je Rückmeldung die
 * gesendete Revision aus der eingefrorenen Kopie und ein Link zur aktuellen.
 * An einem gesendeten Auftrag die Zeile „Prüftab“ (design-studio/20).
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { problemText, type StripAction } from '../../studio/handoffs'
import { useStudioHandoffsStore } from '../../stores/studio-handoffs'
import StudioCheckLine from './StudioCheckLine.vue'
import StudioHandoffDetail from './StudioHandoffDetail.vue'

const store = useStudioHandoffsStore()
const open = ref(false)
const t = useMessages()

const words = computed(() => t.value.studio.handoff)
const strip = computed(() => store.strip)
const word = computed(() => {
  const now = strip.value?.word
  if (!now) return ''
  return now === 'ended' ? words.value.ended : words.value.state[now]
})
/** Wie das Ergebnis zurückkommt, beim Dateiweg mit Grund (design-studio/24, N15). */
const way = computed(() => {
  const via = strip.value?.via
  if (!via) return undefined
  if (via.kind === 'tool') return words.value.way.tool
  return `${words.value.way.file} · ${words.value.fileReasons[via.reason]}`
})
/** Das Auftragsdetail, sobald es etwas zu zeigen hat: gesendete Rückmeldungen oder den Rückweg. */
const detail = computed(() => open.value && (!!store.stripItems || !!way.value))
const labels = computed<Record<StripAction, string>>(() => ({
  hold: words.value.hold,
  discard: words.value.discard,
  deliver: words.value.send,
  resume: words.value.resumeAndSend
}))

/** Warum die letzte Aktion an diesem Auftrag nicht ging; an ihm steht auch, was nicht ging. */
const reason = computed(() => {
  if (!store.problem || store.problemOf !== strip.value?.id || store.preview?.id === store.problemOf) return undefined
  return problemText(store.problem, t.value.studio, t.value.studio.reasons.other)
})

function run(action: StripAction, id: string): void {
  if (action === 'hold') void store.hold(id)
  else if (action === 'discard') void store.discard(id)
  else if (action === 'deliver') void store.deliver(id)
  else void store.resumeAndSend(id)
}
</script>

<template>
  <div v-if="strip" class="handoff-strip" data-handoff-strip>
    <button
      type="button"
      class="text-button mono"
      :aria-expanded="open"
      :aria-label="words.sentItems"
      data-handoff-detail-toggle
      @click="open = !open"
    >
      {{ strip.id }}
    </button>
    <span class="word" :class="{ strong: strip.strong }" data-handoff-state>{{ word }}</span>
    <span class="grow" />
    <button
      v-for="action in strip.actions"
      :key="action"
      type="button"
      class="button"
      :disabled="store.pending"
      :data-handoff-action="action"
      @click="run(action, strip.id)"
    >
      {{ labels[action] }}
    </button>
    <span v-if="reason" class="reason" role="alert" data-handoff-problem>{{ reason }}</span>
    <StudioCheckLine v-if="strip.word === 'sent'" />
    <StudioHandoffDetail v-if="detail" :way="way" />
  </div>
</template>

<style scoped>
/* Wie `.req-strip` im Clickdummy (C12): eine eingelassene Zeile über der Liste, kleine Knöpfe. */
.handoff-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  margin: 0 10px 8px;
  padding: 6px 8px;
  font-size: var(--text-m);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.handoff-strip :deep(.button) {
  min-height: 28px;
  padding: 2px 9px;
  font-size: var(--text-s);
}

.mono {
  color: var(--muted);
  font-family: var(--mono);
}

.word {
  color: var(--muted);
}

.word.strong {
  color: var(--text);
  font-weight: 600;
}

/* Ein Satz: eine eigene Zeile unter den Knöpfen. */
.reason {
  flex-basis: 100%;
  color: var(--red);
  font-size: var(--text-s);
  font-weight: 600;
}

.grow {
  flex: 1;
}
</style>

<script setup lang="ts">
/**
 * „Zusatzargumente“ eines Wegs (cli-aufrufe/09, Q4, Q9): ein Feld, das die Eingabe in Wörter trennt (nie Shell-Text),
 * „Übernehmen“ und „Zurücksetzen“. Ein abgewiesenes Speichern (`flag-locked`, `value-invalid`) steht als Wort am Feld,
 * gespeichert wird nichts. Gespeicherte Flags, die `--help` der CLI nicht nennt, tragen „unbekannt“; ohne lesbare
 * Hilfe „nicht prüfbar“. Nur diese Wörter stehen unter dem Feld, die übrigen nicht ein zweites Mal.
 */
import { computed, ref, watch } from 'vue'
import { extraProblems } from '@src/shared/cli-calls/compose'
import { api } from '@src/renderer/src/app/api'
import { joinWords, splitWords } from './call-view'
import { flagChecks } from './programm'
import { useCallWords } from './texte'

const props = defineProps<{ pathId: string; extra: readonly string[]; help?: string | undefined }>()
const words = useCallWords()
const draft = ref(joinWords(props.extra))
const refused = ref<keyof typeof words.value.reasons>()
/** Nach einem abgewiesenen Speichern: die Wörter mit ihrem Grund. */
const refusedWords = ref<{ word: string; reason: keyof typeof words.value.reasons }[]>([])

// Nur ein anderer gespeicherter Stand ersetzt den Entwurf; ein Neuladen der Vorschau (neues Feld, gleiche Wörter) nicht.
watch(
  () => joinWords(props.extra),
  (saved) => {
    draft.value = saved
    touched()
  }
)

const dirty = computed(() => joinWords(splitWords(draft.value)) !== joinWords(props.extra))
const checks = computed(() =>
  flagChecks(props.extra, props.help).flatMap((check, index) => (check ? [{ word: props.extra[index]!, check }] : []))
)

function touched(): void {
  refused.value = undefined
  refusedWords.value = []
}

async function apply(): Promise<void> {
  touched()
  const args = splitWords(draft.value)
  const reply = args.length
    ? await api.cliCalls.setOverride({ path: props.pathId, change: { part: 'extra', args } })
    : await api.cliCalls.resetOverride({ scope: 'extra', path: props.pathId })
  if (!('reason' in reply)) return
  refused.value = reply.reason
  refusedWords.value = extraProblems(props.pathId, args).flatMap((reason, index) =>
    reason ? [{ word: args[index]!, reason }] : []
  )
}

async function reset(): Promise<void> {
  touched()
  await api.cliCalls.resetOverride({ scope: 'extra', path: props.pathId })
}
</script>

<template>
  <h2 data-setting="call-extra">{{ words.extra }}</h2>
  <form class="call-extra" @submit.prevent="apply">
    <input
      v-model="draft"
      class="call-extra-input"
      name="call-extra"
      :aria-label="words.extra"
      :aria-invalid="refused ? 'true' : undefined"
      spellcheck="false"
      autocomplete="off"
      @input="touched"
    />
    <span class="call-extra-actions">
      <span v-if="refused && !refusedWords.length" class="state error" role="status">{{
        words.reasons[refused]
      }}</span>
      <button class="button" type="submit" :disabled="!dirty">{{ words.apply }}</button>
      <button v-if="extra.length" class="button quiet" type="button" @click="reset">{{ words.reset }}</button>
    </span>
  </form>
  <ul v-if="refusedWords.length" class="call-checks" role="status">
    <li v-for="item in refusedWords" :key="item.word">
      <code>{{ item.word }}</code>
      <span class="state error">{{ words.reasons[item.reason] }}</span>
    </li>
  </ul>
  <ul v-else-if="checks.length" class="call-checks">
    <li v-for="item in checks" :key="item.word">
      <code>{{ item.word }}</code>
      <span class="state" :class="{ error: item.check === 'unknown' }">{{
        item.check === 'unknown' ? words.states.unknown : words.states.unchecked
      }}</span>
    </li>
  </ul>
</template>

<style scoped>
.call-extra {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 0;
}

.call-extra-input {
  flex: 1 1 260px;
  min-width: 0;
  font-family: var(--mono);
}

.call-extra-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.state {
  color: var(--muted);
  font-size: var(--text-s);
}

.state.error {
  color: var(--red);
}

input[aria-invalid='true'] {
  border-color: var(--red);
}

.call-checks {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin: 0 0 4px;
  padding: 0;
  list-style: none;
}

.call-checks li {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.call-checks code {
  font: var(--text-s) / 1.4 var(--mono);
}
</style>

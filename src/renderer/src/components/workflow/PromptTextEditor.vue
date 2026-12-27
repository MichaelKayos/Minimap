<script setup lang="ts">
/**
 * Der Entwurf eines Prompttexts im Reiter „Prompt-Texte“ (cli-aufrufe/25, P1, Q14, Q34, Q39): Kennung und Gruppe, Sprache des
 * Texts (je Sprache eine eigene Abweichung), das Feld, Zustand oder Grund als Wort, Zeichen und Grenze, „Speichern“,
 * „Verwerfen“, „Zurücksetzen“. Darunter die Sperren (Platzhalter und gesperrte Teile), die dem Entwurf beim Tippen
 * folgen, und bei einer Abweichung die Vorgabe zum Vergleich. Ein ganz gesperrter Text (`block.untrusted`) steht nur
 * lesend da.
 */
import { computed, useId } from 'vue'
import { LANGUAGES, type Language } from '../../../../shared/i18n'
import type { PromptTextView } from '../../../../shared/prompts/prompt-file'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { groupOf, stateOf, type ReasonWord } from '../../workflow/prompt-texts'
import PromptTextLocks from './PromptTextLocks.vue'

const props = defineProps<{
  views: Record<Language, PromptTextView>
  language: Language
  /** Der Entwurf in `language`, solange er nicht gespeichert ist. */
  draft: string | undefined
  refused: ReasonWord | undefined
  busy: boolean
}>()
const emit = defineEmits<{
  language: [language: Language]
  input: [text: string]
  save: []
  discard: []
  reset: []
}>()

const t = useMessages()
const words = computed(() => t.value.workflow.promptTexts)
const id = useId()
const view = computed(() => props.views[props.language])
const text = computed(() => props.draft ?? view.value.text)
const state = computed(() => stateOf(view.value))
const over = computed(() => text.value.length > view.value.limit)
const group = computed(() => {
  const name = groupOf(view.value.id)
  return name ? words.value.groups[name] : ''
})
/** Grund, Entwurf oder Zustand als Wort, in dieser Folge. */
const status = computed(() => {
  if (props.refused) return words.value.reasons[props.refused]
  return props.draft !== undefined ? words.value.states.draft : words.value.states[state.value]
})
const deviates = computed(() => state.value === 'overridden' || state.value === 'default-changed')
const count = (value: number) => value.toLocaleString(currentLocale())

const stateWord = (language: Language) => {
  const own = stateOf(props.views[language])
  return own === 'default' || own === 'fixed' ? '' : words.value.states[own]
}
</script>

<template>
  <div class="prompt-editor" :data-text="view.id" :data-language="language" :data-state="state">
    <div class="prompt-head">
      <span class="prompt-title">
        <code :id="`${id}-name`" class="prompt-id">{{ view.id }}</code>
        <span class="prompt-group">{{ group }}</span>
      </span>
      <div class="segmented prompt-languages" role="group" :aria-label="words.language">
        <button
          v-for="candidate in LANGUAGES"
          :key="candidate"
          type="button"
          :aria-pressed="candidate === language"
          :data-language="candidate"
          @click="emit('language', candidate)"
        >
          {{ words.languages[candidate]
          }}<span v-if="stateWord(candidate)" class="prompt-language-state"> · {{ stateWord(candidate) }}</span>
        </button>
      </div>
    </div>

    <textarea
      class="prompt-text-field"
      :value="text"
      :aria-labelledby="`${id}-name`"
      :aria-invalid="refused ? 'true' : undefined"
      :readonly="view.fixed"
      :lang="language"
      rows="11"
      spellcheck="false"
      @input="emit('input', ($event.target as HTMLTextAreaElement).value)"
    ></textarea>

    <div class="prompt-foot">
      <span class="state" :class="{ error: refused }" role="status">
        {{ status }}
      </span>
      <span v-if="!view.fixed" class="prompt-count" :class="{ error: over }">
        {{ count(text.length) }} / {{ count(view.limit) }} {{ words.chars }}
      </span>
      <span v-if="!view.fixed" class="prompt-actions">
        <button
          v-if="deviates && draft === undefined"
          type="button"
          class="button quiet"
          :disabled="busy"
          @click="emit('reset')"
        >
          {{ words.reset }}
        </button>
        <button v-if="draft !== undefined" type="button" class="button quiet" :disabled="busy" @click="emit('discard')">
          {{ words.discard }}
        </button>
        <button
          type="button"
          class="button primary prompt-save"
          :disabled="busy || draft === undefined"
          @click="emit('save')"
        >
          {{ words.save }}
        </button>
      </span>
    </div>

    <PromptTextLocks :view="view" :text="text" />

    <details v-if="deviates" class="prompt-default">
      <summary>{{ state === 'default-changed' ? words.showNewDefault : words.showDefault }}</summary>
      <pre :lang="language">{{ view.default }}</pre>
    </details>
  </div>
</template>

<style scoped>
.prompt-editor {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.prompt-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
}

.prompt-title {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.prompt-id {
  font: 600 var(--text-m) / 1.4 var(--mono);
  overflow-wrap: anywhere;
}

.prompt-group {
  color: var(--muted);
  font-size: var(--text-s);
}

.prompt-languages button {
  min-height: 28px;
  padding: 3px 10px;
  font-size: var(--text-s);
}

.prompt-language-state {
  color: var(--muted);
}

.prompt-text-field {
  box-sizing: border-box;
  width: 100%;
  margin: 0;
  font: var(--text-m) / 1.5 var(--mono);
  resize: vertical;
}

.prompt-text-field[readonly] {
  color: var(--muted);
}

.prompt-text-field[aria-invalid='true'] {
  border-color: var(--red);
}

.prompt-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}

.state,
.prompt-count {
  color: var(--muted);
  font-size: var(--text-s);
}

.state.error,
.prompt-count.error {
  color: var(--red);
}

.prompt-actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.prompt-default summary {
  padding: 4px 0;
  color: var(--muted);
  cursor: pointer;
}

.prompt-default pre {
  margin: 6px 0 8px;
  padding: 8px 10px;
  color: var(--muted);
  font: var(--text-s) / 1.5 var(--mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
</style>

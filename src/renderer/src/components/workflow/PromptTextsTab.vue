<script setup lang="ts">
/**
 * Der Reiter „Prompt-Texte“ in Einstellungen › Workflow › Vorlagen (cli-aufrufe/25, Q13, Q34, Q39; Entwurf aus dem
 * Clickdummy 24): links die Liste der Texte des Katalogs, rechts der Entwurf des gewählten in einer Sprache. Liest die
 * Texte aus dem Store `prompt-texts` (Vertrag `prompts.texts`, neu nach jedem `prompts.changed`); speichert
 * ausdrücklich über den Store (`prompts.override.set`) und setzt über ihn zurück (`prompts.override.reset`), je Text und Sprache. Ein
 * Entwurf bleibt je Text und Sprache, bis er gespeichert oder verworfen ist; ein abgewiesener behält seinen Grund als
 * Wort, gespeichert wird nichts. Die Sprache des Texts beginnt mit der Sprache der App und wird nicht gemerkt.
 * Ohne Props einsetzbar; Auswahl und Filter lassen sich binden (Clickdummy).
 */
import { computed, reactive, ref } from 'vue'
import type { Language } from '../../../../shared/i18n'
import type { PromptTextId } from '../../../../shared/prompts/texts/ids'
import { currentLanguage } from '../../composables/use-i18n'
import { usePromptTextsStore } from '../../stores/prompt-texts'
import { draftIds, draftKey, itemsOf, type ReasonWord } from '../../workflow/prompt-texts'
import PromptTextEditor from './PromptTextEditor.vue'
import PromptTextList from './PromptTextList.vue'

const props = defineProps<{ language?: Language | undefined }>()
const selected = defineModel<PromptTextId | undefined>('selected')
const filter = defineModel<string>('filter', { default: '' })

const store = usePromptTextsStore()
const items = computed(() => itemsOf(store.allViews()))
const chosen = computed(() => selected.value ?? items.value[0]?.id)
const current = computed(() => items.value.find((item) => item.id === chosen.value))
const textLanguage = ref<Language>(props.language ?? currentLanguage())
const drafts = reactive(new Map<string, string>())
const refused = reactive(new Map<string, ReasonWord>())
const busy = ref(false)
const here = computed(() => (chosen.value ? draftKey(chosen.value, textLanguage.value) : ''))
const withDraft = computed(() => draftIds(drafts.keys()))

function input(text: string): void {
  refused.delete(here.value)
  const saved = current.value?.views[textLanguage.value].text
  if (text === saved) drafts.delete(here.value)
  else drafts.set(here.value, text)
}

async function save(): Promise<void> {
  const text = drafts.get(here.value)
  const id = chosen.value
  if (text === undefined || !id) return
  const at = here.value
  busy.value = true
  try {
    const reply = await store.save(id, textLanguage.value, text)
    if ('reason' in reply) refused.set(at, reply.reason)
    else {
      drafts.delete(at)
      refused.delete(at)
    }
  } finally {
    busy.value = false
  }
}

async function reset(): Promise<void> {
  const id = chosen.value
  if (!id) return
  const at = here.value
  busy.value = true
  try {
    const reply = await store.reset(id, textLanguage.value)
    if ('reason' in reply) refused.set(at, reply.reason)
    else refused.delete(at)
  } finally {
    busy.value = false
  }
}

function discard(): void {
  drafts.delete(here.value)
  refused.delete(here.value)
}
</script>

<template>
  <div class="prompt-texts-frame" data-tab-panel="prompts">
    <div class="prompt-texts">
      <PromptTextList
        v-if="chosen"
        v-model:filter="filter"
        :items="items"
        :selected="chosen"
        :drafts="withDraft"
        @choose="selected = $event"
      />
      <PromptTextEditor
        v-if="current"
        :views="current.views"
        :language="textLanguage"
        :draft="drafts.get(here)"
        :refused="refused.get(here)"
        :busy="busy"
        @language="textLanguage = $event"
        @input="input"
        @save="save"
        @discard="discard"
        @reset="reset"
      />
    </div>
  </div>
</template>

<style scoped>
/* Liste links, Entwurf rechts wie im Reiter „Vorlagen“; schmal untereinander. */
.prompt-texts-frame {
  container-type: inline-size;
}

.prompt-texts {
  display: grid;
  grid-template-columns: minmax(200px, 250px) minmax(0, 1fr);
  gap: 16px;
}

@container (max-width: 599px) {
  .prompt-texts {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

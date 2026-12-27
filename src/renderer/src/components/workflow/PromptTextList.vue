<script setup lang="ts">
/**
 * Die Liste links im Reiter „Prompt-Texte“ (cli-aufrufe/25, Q39): Filter, dann die Texte nach Gruppen (Präfix der
 * Kennung, `ollama.result.*` für sich), je Text Kennung, erste Zeile in der Sprache der App und, wo nicht Vorgabe, der
 * Zustand je Sprache als Wort. Feste Höhe, rollt; der gewählte Text rollt beim Öffnen in die Sicht. Was ein Klick
 * öffnet, entscheidet der Reiter (`choose`).
 */
import { computed, useTemplateRef, watch } from 'vue'
import { LANGUAGES } from '../../../../shared/i18n'
import type { PromptTextId } from '../../../../shared/prompts/texts/ids'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { filterItems, firstLine, groupItems, stateOf, type PromptItem } from '../../workflow/prompt-texts'

const props = defineProps<{
  items: readonly PromptItem[]
  selected: PromptTextId
  /** Texte mit einem Entwurf, der nicht gespeichert ist. */
  drafts: ReadonlySet<PromptTextId>
}>()
const emit = defineEmits<{ choose: [id: PromptTextId] }>()
const filter = defineModel<string>('filter', { required: true })

const t = useMessages()
const words = computed(() => t.value.workflow.promptTexts)
const list = useTemplateRef<HTMLElement>('list')
const groups = computed(() => groupItems(filterItems(props.items, filter.value)))

/** Die Zustände eines Texts, die nicht „Vorgabe“ sind: gesperrt einmal, sonst je Sprache. */
function marks(item: PromptItem): string[] {
  if (item.views.de.fixed) return [words.value.states.fixed]
  const own = LANGUAGES.flatMap((language) => {
    const state = stateOf(item.views[language])
    return state === 'default' ? [] : [`${language.toUpperCase()} · ${words.value.states[state]}`]
  })
  return props.drafts.has(item.id) ? [...own, words.value.states.draft] : own
}

/** Rollt den gewählten Text in die Sicht der Liste, sobald die Texte da sind; die Seite rollt nicht mit. */
watch(
  () => props.items.length > 0,
  (ready) => {
    const box = list.value
    const item = box?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!ready || !box || !item) return
    box.scrollTop = item.offsetTop - box.clientHeight / 3
  },
  { flush: 'post' }
)
</script>

<template>
  <div class="prompt-list-side">
    <span class="search-field">
      <input
        v-model="filter"
        class="search"
        type="search"
        maxlength="200"
        :placeholder="words.filter"
        :aria-label="words.filter"
      />
    </span>
    <div ref="list" class="prompt-list">
      <p v-if="!groups.length" class="prompt-none">{{ words.noMatch }}</p>
      <section v-for="entry in groups" :key="entry.group" class="prompt-group">
        <h3 class="prompt-group-name">
          {{ words.groups[entry.group] }} <span class="prompt-count">{{ entry.items.length }}</span>
        </h3>
        <ul>
          <li v-for="item in entry.items" :key="item.id">
            <button
              type="button"
              class="prompt-item"
              :data-text="item.id"
              :aria-current="item.id === selected || undefined"
              @click="emit('choose', item.id)"
            >
              <code class="prompt-item-id">{{ item.id }}</code>
              <span class="prompt-item-line">{{ firstLine(item.views[currentLanguage()].text) }}</span>
              <span v-if="marks(item).length" class="prompt-item-marks">
                <span v-for="mark in marks(item)" :key="mark" class="prompt-mark">{{ mark }}</span>
              </span>
            </button>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<style scoped>
.prompt-list-side {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.search-field input {
  box-sizing: border-box;
  width: 100%;
}

/* Feste Höhe, rollt: Der Katalog hat über hundert Texte. */
.prompt-list {
  position: relative;
  max-height: 600px;
  overflow-y: auto;
  padding-right: 4px;
}

.prompt-none {
  margin: 8px 0;
  color: var(--muted);
}

.prompt-group + .prompt-group {
  margin-top: 12px;
}

.prompt-group-name {
  margin: 0 0 4px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.prompt-count {
  font-weight: 400;
}

.prompt-group ul {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.prompt-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  padding: 6px 8px;
  color: var(--text);
  font: inherit;
  text-align: left;
  background: none;
  border: 1px solid transparent;
  border-radius: var(--radius-m);
  cursor: pointer;
}

.prompt-item:hover {
  background: var(--hover);
}

.prompt-item[aria-current='true'] {
  background: var(--selected);
  border-color: var(--line-strong);
}

.prompt-item-id {
  font: 600 var(--text-s) / 1.4 var(--mono);
  overflow-wrap: anywhere;
}

.prompt-item-line {
  overflow: hidden;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.4;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.prompt-item-marks {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.prompt-mark {
  padding: 0 5px;
  color: var(--text);
  font-size: var(--text-s);
  line-height: 1.5;
  white-space: nowrap;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-s);
}
</style>

<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { FolderList } from '../../../../shared/new-session'
import { fuzzyMatches } from '../../explorer/fuzzy'
import { useCombobox } from '../../composables/use-combobox'
import { useMessages } from '../../composables/use-i18n'
import { fieldText, hitsNote, listAria, SHOWN_FOLDER_HITS } from '../../search/folder-search-logic'
import AppIcon from '../ui/AppIcon.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'

/** Suchfeld über die Ordner der Umgebung, wie Cmd+P, nur Ordner. */
const props = defineProps<{
  /** `undefined`, solange die Ordner noch gelesen werden. */
  list?: FolderList | undefined
  environmentName: string
}>()
/** Der gewählte Ordner, relativ zur Umgebung. `''` ist die Umgebung selbst. */
const folder = defineModel<string>({ required: true })

const SHOWN_HITS = SHOWN_FOLDER_HITS
const t = useMessages()

const { query, highlighted, invalid, listOpen, hits, open, escape, pick, move, enter, focus, blur, settle } =
  useCombobox(
    (words) => (props.list ? fuzzyMatches(props.list.folders, words, SHOWN_HITS) : []),
    (path: string) => (folder.value = path),
    useTemplateRef('field'),
    useTemplateRef('options')
  )

function label(path: string): string {
  return path || t.value.files.folderSearch.wholeEnvironment(props.environmentName)
}

const listAriaState = computed(() => listAria(listOpen.value, !!props.list, hits.value.length, highlighted.value))
const placeholder = computed(() => (query.value === undefined ? '' : t.value.files.folderSearch.placeholder))

defineExpose({ settle })
</script>

<template>
  <div class="search">
    <input
      ref="field"
      :value="fieldText(query, label(folder))"
      type="text"
      role="combobox"
      :aria-label="t.files.folderSearch.field"
      :aria-expanded="listOpen"
      :aria-controls="listAriaState.controls"
      :aria-activedescendant="listAriaState.activeDescendant"
      :aria-describedby="listAriaState.describedBy"
      :aria-invalid="invalid"
      aria-autocomplete="list"
      autocomplete="off"
      spellcheck="false"
      :placeholder="placeholder"
      @input="query = ($event.target as HTMLInputElement).value"
      @focus="focus"
      @click="open"
      @blur="blur"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
      @keydown.enter.exact.prevent="!$event.isComposing && enter()"
      @keydown.esc="escape"
    />
    <!-- Ohne „prevent“ nähme der Klick dem Feld den Fokus, und die Liste ginge zu. -->
    <div v-if="listOpen" class="results" @mousedown.prevent>
      <LoadingNotice v-if="!list" id="folder-search-hint" class="hint" :label="t.files.folderSearch.reading" />
      <template v-else>
        <ul id="folder-hits" role="listbox" :aria-label="t.files.folderSearch.hits">
          <li
            v-for="(hit, index) in hits"
            :key="hit"
            ref="options"
            :id="`folder-hit-${index}`"
            role="option"
            :aria-selected="index === highlighted"
            :class="{ highlighted: index === highlighted }"
            @click="pick(hit)"
          >
            <AppIcon name="folder" /> <span class="hit-name">{{ label(hit) }}</span>
          </li>
        </ul>
        <p v-if="hitsNote(hits.length) === 'noMatch'" id="folder-search-hint" class="hint" role="status">
          {{ t.files.folderSearch.noMatch }}
        </p>
        <p v-else-if="hitsNote(hits.length) === 'firstHits'" class="hint">
          {{ t.files.folderSearch.firstHits(SHOWN_HITS) }}
        </p>
        <p v-if="list.truncated" class="hint">
          {{ t.files.folderSearch.tooManyFolders }}
        </p>
      </template>
    </div>
  </div>
</template>

<style scoped>
.search {
  position: relative;
}

input {
  width: 100%;
  box-sizing: border-box;
}

/* Über den Feldern darunter. */
.results {
  position: absolute;
  z-index: 1;
  top: 100%;
  right: 0;
  left: 0;
  max-height: min(220px, 35vh);
  margin-top: 4px;
  overflow: auto;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

ul {
  margin: 0;
  padding: 4px;
  list-style: none;
}

li {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 8px;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.hit-name {
  min-width: 0;
  overflow-wrap: anywhere;
}

li:hover {
  background: var(--hover);
}

li.highlighted {
  color: var(--accent);
  background: var(--selected);
}

.hint {
  margin: 0;
  padding: 3px 8px;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>

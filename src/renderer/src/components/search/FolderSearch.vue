<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { FolderList } from '../../../../shared/new-session'
import { fuzzyMatches } from '../../explorer/fuzzy'
import { useCombobox } from '../../composables/use-combobox'
import { useMessages } from '../../composables/use-i18n'
import { fieldText, hitsHints, listAria, SHOWN_FOLDER_HITS, type HitsHint } from '../../search/folder-search-logic'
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

const { query, highlighted, listOpen, hits, pick, settle, fieldBinding } = useCombobox(
  (words) => (props.list ? fuzzyMatches(props.list.folders, words, SHOWN_HITS) : []),
  (path: string) => (folder.value = path),
  useTemplateRef('field'),
  useTemplateRef('options')
)

function label(path: string): string {
  return path || t.value.files.folderSearch.wholeEnvironment(props.environmentName)
}

const hints = computed(() => (props.list ? hitsHints(hits.value.length, props.list.truncated) : []))
function hintText(kind: HitsHint['kind']): string {
  const words = t.value.files.folderSearch
  if (kind === 'noMatch') return words.noMatch
  return kind === 'firstHits' ? words.firstHits(SHOWN_HITS) : words.tooManyFolders
}

const listAriaState = computed(() => listAria(listOpen.value, !!props.list, hits.value.length, highlighted.value))
const binding = fieldBinding(() => listAriaState.value)
const placeholder = computed(() => (query.value === undefined ? '' : t.value.files.folderSearch.placeholder))

defineExpose({ settle })
</script>

<template>
  <div class="search">
    <input
      ref="field"
      v-bind="binding"
      :value="fieldText(query, label(folder))"
      :aria-label="t.files.folderSearch.field"
      :placeholder="placeholder"
    />
    <!-- Ohne „prevent“ nähme der Klick dem Feld den Fokus, und die Liste ginge zu. -->
    <div v-if="listOpen" class="combobox-results" @mousedown.prevent>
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
        <p v-for="hint in hints" :id="hint.id" :key="hint.kind" class="hint" :role="hint.role">
          {{ hintText(hint.kind) }}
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

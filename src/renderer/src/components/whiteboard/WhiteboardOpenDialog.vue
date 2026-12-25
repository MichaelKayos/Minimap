<script setup lang="ts">
/** „Whiteboard öffnen“ (app-whiteboards/06): die gespeicherten Whiteboards des Projekts, mit Suche. */
import { computed, ref } from 'vue'
import type { ListedWhiteboard, UnreadableWhiteboard } from '../../../../shared/whiteboard/saved'
import { useMessages } from '../../composables/use-i18n'
import { whiteboardReasonText } from '../../whiteboard/file-texts'
import WhiteboardDialog from './WhiteboardDialog.vue'
import WhiteboardFileLabel from './WhiteboardFileLabel.vue'

/** So viele Zeilen zeigt der Dialog höchstens; die Suche findet auch die übrigen. */
const MAX_ROWS = 1_000

const props = defineProps<{
  files: readonly ListedWhiteboard[]
  unreadable: readonly UnreadableWhiteboard[]
  /** Die Suche fand nicht alles. */
  truncated?: boolean
  /** Name der Umgebung: So heißt der Ordner einer Datei, die direkt in ihr liegt. */
  root: string
}>()
const emit = defineEmits<{ open: [file: ListedWhiteboard]; close: [] }>()

const t = useMessages()
const query = ref('')
/** Fremde Canvas-Dateien gehören nicht in die Liste; ein Whiteboard, das sich nicht lesen lässt, mit seinem Grund. */
const rows = computed(() => {
  const words = query.value.trim().toLowerCase()
  return [...props.files, ...props.unreadable.filter(({ reason }) => reason !== 'not-a-whiteboard')]
    .filter(({ name }) => name.toLowerCase().includes(words))
    .sort((a, b) => a.name.localeCompare(b.name) || a.path.localeCompare(b.path))
    .slice(0, MAX_ROWS)
    .map((file) => ({ file, folder: file.folder === '' ? props.root : file.folder }))
})
</script>

<template>
  <WhiteboardDialog name="whiteboard-open" :title="t.whiteboard.open" @close="emit('close')">
    <div class="content">
      <input
        v-model="query"
        type="search"
        :aria-label="t.whiteboard.search"
        :placeholder="t.whiteboard.search"
        autofocus
      />
      <ul v-if="rows.length > 0">
        <li v-for="{ file, folder } in rows" :key="file.path">
          <div v-if="'reason' in file" class="file unreadable">
            <WhiteboardFileLabel
              :name="file.name"
              :path="file.path"
              :folder="folder"
              :kind="whiteboardReasonText(file.reason, t)"
            />
          </div>
          <button v-else type="button" class="file" @click="emit('open', file)">
            <WhiteboardFileLabel
              :name="file.name"
              :path="file.path"
              :folder="folder"
              :kind="file.page ? t.whiteboard.page : t.whiteboard.board"
            />
          </button>
        </li>
      </ul>
      <p v-else class="none">{{ t.whiteboard.none }}</p>
      <p v-if="truncated" class="truncated">{{ t.whiteboard.truncated }}</p>
    </div>
  </WhiteboardDialog>
</template>

<style scoped>
.whiteboard-open {
  width: min(460px, calc(100vw - 24px));
}

.content {
  display: grid;
  gap: 10px;
  padding: 14px 16px 16px;
}

input {
  width: 100%;
}

ul {
  height: 260px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

.file {
  display: flex;
  gap: 12px;
  align-items: center;
  width: 100%;
  min-height: 34px;
  padding: 4px 8px;
  color: inherit;
  font: inherit;
  text-align: start;
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.file.unreadable {
  box-sizing: border-box;
  cursor: default;
}

button.file:hover {
  background: var(--selected);
}

.file:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.none {
  height: 260px;
}

.none,
.truncated {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>

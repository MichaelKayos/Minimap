<script setup lang="ts">
/** Die Textdateien an einer Nachricht, jede mit ihrem Namen und einem Knopf zum Entfernen. */
import { FileText, X } from '@lucide/vue'
import type { ImageInput } from '../../composables/use-images'
import { useRemoteText } from '../../composables/use-remote-text'

const props = defineProps<{ images: ImageInput; locked: boolean }>()
const emit = defineEmits<{ emptied: [] }>()
const t = useRemoteText()
/** Der Knopf verschwindet mit seiner Datei: Der Fokus geht ins Textfeld. */
function remove(index: number): void {
  props.images.removeFile(index)
  emit('emptied')
}
</script>

<template>
  <ul>
    <li v-for="(file, index) in images.files" :key="file.name">
      <FileText :size="16" aria-hidden="true" /><span class="truncate">{{ file.name }}</span>
      <button
        type="button"
        class="icon-button"
        :aria-label="t.images.removeFile(file.name)"
        :disabled="locked"
        @mousedown.prevent
        @click="remove(index)"
      >
        <X :size="16" aria-hidden="true" />
      </button>
    </li>
  </ul>
</template>

<style scoped>
ul {
  display: grid;
  gap: 4px;
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
  padding-left: 10px;
  font-size: var(--text-m);
  background: var(--composer-control);
  border-radius: var(--radius-m);
}

li > svg {
  flex: none;
  color: var(--muted);
}

.truncate {
  flex: 1;
}

.icon-button {
  flex: none;
  width: 44px;
  height: 44px;
}
</style>

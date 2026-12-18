<script setup lang="ts">
import { computed } from 'vue'
import { Check } from '@lucide/vue'
import type { ChangeFile } from '../../../../shared/sessions/native-changes'
import { useMessages } from '../../composables/use-i18n'
import { changeCount, fileKey } from '../../sessions/native-changes'
const props = defineProps<{
  files: ChangeFile[]
  current: ChangeFile | undefined
  marked: (file: ChangeFile) => boolean
  locked: boolean
}>()
defineEmits<{ select: [key: string] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChanges)
const rows = computed(() =>
  props.files.map((file) => ({
    file,
    key: fileKey(file),
    counts: changeCount([file]),
    marked: props.marked(file),
    info: file.actions.includes('unstage') ? t.value.staged : t.value.state[file.state]
  }))
)
</script>
<template>
  <nav :aria-label="t.title">
    <button
      v-for="row in rows"
      :key="row.key"
      type="button"
      class="file"
      :disabled="locked"
      :aria-current="row.file === current"
      @click="$emit('select', row.key)"
    >
      <bdi>{{ row.file.entry }}</bdi>
      <span class="meta">
        <Check v-if="row.marked" :size="13" :aria-label="messages.nativeChat.review.checked" />
        {{ row.info }}
        <span class="added">+{{ row.counts.added }}</span>
        <span class="removed">−{{ row.counts.removed }}</span>
      </span>
    </button>
  </nav>
</template>
<style scoped>
nav {
  padding: 6px;
  min-width: 0;
  overflow: auto;
  border-right: 1px solid var(--line);
  background: var(--sidebar);
}
.file {
  display: block;
  width: 100%;
  text-align: left;
  color: var(--text);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-m);
  padding: 8px;
  cursor: pointer;
  font: inherit;
  font-size: var(--text-m);
  overflow-wrap: anywhere;
  margin-bottom: 2px;
}
.file:disabled {
  cursor: default;
}
.file:enabled:hover {
  background: var(--hover);
}
.file[aria-current='true'] {
  background: var(--selected);
  border-color: var(--line-accent);
}
.meta {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 4px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
  font-size: var(--text-s);
}
.added {
  color: var(--green);
  margin-left: auto;
}
.removed {
  color: var(--red);
}
@media (max-width: 720px) {
  nav {
    display: flex;
    gap: 4px;
    border-right: none;
    border-bottom: 1px solid var(--line);
    max-height: 18vh;
  }
  .file {
    flex: none;
    width: auto;
    min-width: 11rem;
    max-width: 80%;
  }
}
</style>

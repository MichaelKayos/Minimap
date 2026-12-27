<script setup lang="ts">
import { computed } from 'vue'
import type { GitPublishStatus } from '../../../../shared/sessions/native-git'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ state: GitPublishStatus; locked: boolean }>()
const emit = defineEmits<{ base: [name: string] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeGit)
const comparison = computed(() => props.state.comparison)
function choose(event: Event) {
  if (event.target instanceof HTMLSelectElement) emit('base', event.target.value)
}
</script>
<template>
  <section>
    <div class="branches">
      <div>
        {{ t.branch }} <bdi>{{ state.branch }}</bdi> · <code :title="state.head">{{ state.head.slice(0, 9) }}</code>
      </div>
      <label v-if="state.bases.length"
        >{{ t.base }}
        <select :value="state.base" :disabled="locked" @change="choose">
          <option v-for="name in state.bases" :key="name" :value="name">{{ name }}</option>
        </select>
      </label>
    </div>
    <details v-if="comparison">
      <summary>
        {{ t.comparison }} · <code>{{ comparison.ancestor.slice(0, 9) }}</code> ({{ comparison.files.length }})
      </summary>
      <p v-if="comparison.partial">{{ t.partial }}</p>
      <div class="files">
        <div v-for="file in comparison.files" :key="file.entry" class="file">
          <bdi>{{ file.entry }}</bdi>
          <span v-if="file.added !== null" class="added">+{{ file.added }}</span>
          <span v-if="file.removed !== null" class="removed">−{{ file.removed }}</span>
        </div>
      </div>
    </details>
    <p v-else-if="state.base">{{ t.unavailable }}</p>
  </section>
</template>
<style scoped>
section {
  border-bottom: 1px solid var(--line);
  padding: 12px 16px;
  background: var(--sidebar);
}
.branches,
.file,
label {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  min-width: 0;
}
.branches {
  justify-content: space-between;
}
.branches > div,
label {
  min-width: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
}
select {
  max-width: min(100%, 18rem);
}
details {
  font-size: var(--text-s);
  margin-top: 7px;
  color: var(--muted);
}
summary {
  cursor: pointer;
  overflow-wrap: anywhere;
}
.files {
  max-height: 18vh;
  overflow: auto;
}
.file {
  padding: 4px 0;
  user-select: text;
}
bdi {
  color: var(--text);
  font-weight: 550;
  overflow-wrap: anywhere;
  margin-right: auto;
}
.added {
  color: var(--green);
}
.removed {
  color: var(--red);
}
</style>

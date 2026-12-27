<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
const props = defineProps<{ text: string; ignored: boolean }>()
defineEmits<{ open: [path: string] }>()
const messages = useGitCenterMessages()
const c = computed(() => messages.value.gitCenter)
const query = ref('')
const page = ref(0)
const size = 100
const paths = computed(() => props.text.split('\0').filter(Boolean))
const matches = computed(() => {
  const needle = query.value.trim().toLowerCase()
  return needle ? paths.value.filter((path) => path.toLowerCase().includes(needle)) : paths.value
})
const start = computed(() => page.value * size)
const shown = computed(() => matches.value.slice(start.value, start.value + size))
const list = ref<HTMLElement>()
watch([query, paths], () => {
  page.value = 0
})
watch([start, matches], () => {
  if (list.value) list.value.scrollTop = 0
})
</script>
<template>
  <div class="paths">
    <input
      type="search"
      v-model="query"
      :aria-label="c.filterPaths"
      :placeholder="c.filterPaths"
      class="git-mono-input"
    />
    <div class="pages" v-if="matches.length">
      <button v-if="matches.length > size" type="button" class="button small" :disabled="page === 0" @click="page--">
        {{ c.previous }}
      </button>
      <small role="status">{{ c.pathRange(start + 1, start + shown.length, matches.length) }}</small>
      <button
        v-if="matches.length > size"
        type="button"
        class="button small"
        :disabled="start + size >= matches.length"
        @click="page++"
      >
        {{ c.next }}
      </button>
    </div>
    <p v-else role="status">{{ c.emptyResult }}</p>
    <div class="path-list" ref="list">
      <button v-for="path in shown" :key="path" class="row" :disabled="ignored" @click="$emit('open', path)">
        <bdi>{{ path }}</bdi>
      </button>
    </div>
  </div>
</template>
<style scoped>
.paths {
  min-height: 0;
  display: flex;
  flex-direction: column;
  flex: 1;
}
.pages {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  padding: 6px 12px;
  gap: 4px;
}
.path-list {
  overflow: auto;
  min-height: 0;
}
.path-list .row:disabled {
  opacity: 1;
  cursor: text;
  user-select: text;
  background: none;
}
</style>

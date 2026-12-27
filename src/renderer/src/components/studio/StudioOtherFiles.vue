<script setup lang="ts">
import { computed } from 'vue'
import { useStudioStore } from '../../stores/studio'
import { useMessages } from '../../composables/use-i18n'

const studio = useStudioStore()
const t = useMessages()
const unset = computed(() => studio.snapshot.unset)
const problems = computed(() => studio.snapshot.problems)
</script>
<template>
  <template v-if="unset.length">
    <h3 id="studio-unset" class="side-section">{{ t.studio.unset(unset.length) }}</h3>
    <ul class="side-items" aria-labelledby="studio-unset">
      <li
        v-for="clickdummy in unset"
        :key="clickdummy.path"
        class="unset"
        tabindex="0"
        data-studio-unset
        @click="studio.openUnset(clickdummy)"
        @keydown.enter.prevent="studio.openUnset(clickdummy)"
      >
        <span class="name">{{ clickdummy.area }} · {{ clickdummy.topic }}</span>
        <span class="path" :title="clickdummy.path">{{ clickdummy.path }}</span>
      </li>
    </ul>
  </template>
  <template v-if="problems.length">
    <h3 id="studio-problems" class="side-section">{{ t.studio.problems(problems.length) }}</h3>
    <ul class="side-items" aria-labelledby="studio-problems">
      <li v-for="problem in problems" :key="problem.file" class="problem">
        <span class="path" :title="problem.file">{{ problem.file }}</span>
        <span class="reason">{{ t.studio.problem[problem.reason] }}</span>
      </li>
    </ul>
  </template>
</template>
<style scoped>
.unset,
.problem {
  display: grid;
  gap: 1px;
  min-width: 0;
  padding: 6px 8px;
  border-radius: var(--radius-s);
}

.unset {
  cursor: pointer;
}

.unset:hover {
  background: var(--hover);
}

.unset:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.name {
  overflow: hidden;
  font-size: var(--text-m);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.path,
.reason {
  overflow: hidden;
  color: var(--muted);
  font-size: var(--text-s);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.path {
  font-family: var(--mono);
}

.reason {
  color: var(--red);
}
</style>

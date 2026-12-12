<script setup lang="ts">
/**
 * Hinweise zum Basisordner über der Feature-Liste: Fehler gerahmt in Rot, ein
 * fehlender Ordner ruhig (ohne Features sagt es der leere Zustand), dazu die
 * Dateien, die sich nicht lesen ließen.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { rootNotices } from '../../workflow/feature-list'

/** `notices`: die Hinweise aus `rootNotices`; `count`: alle unlesbaren Dateien, nicht nur die genannten. */
const props = defineProps<{ root: string; notices: ReturnType<typeof rootNotices>; unreadableCount: number }>()

const t = useMessages()

const problem = computed(() => props.notices.problem)
const problemShown = computed(() => !!problem.value && !props.notices.missingInEmpty)
const missing = computed(() => problem.value === 'missing')
const unreadableShown = computed(() => props.notices.unreadable)
const unreadableMore = computed(() => props.notices.unreadableMore)
</script>

<template>
  <p v-if="problemShown" class="problem" :class="{ error: !missing }" :role="missing ? 'status' : 'alert'">
    {{ t.workflow.features.rootProblem(root, problem!) }}
    <template v-if="missing"> {{ t.workflow.features.missingRootHint }}</template>
  </p>
  <div v-if="unreadableCount" class="problem error" role="alert">
    <p>{{ t.workflow.features.unreadableHead(unreadableCount) }}</p>
    <ul class="paths">
      <li v-for="path in unreadableShown" :key="path"><code>{{ path }}</code></li>
      <li v-if="unreadableMore">{{ t.workflow.features.unreadableMore(unreadableMore) }}</li>
    </ul>
  </div>
</template>

<style scoped>
/* Hinweise zum Basisordner: gerahmt, Fehler in Rot. */
.problem {
  margin: 0 0 12px;
  padding: 8px 12px;
  color: var(--muted);
  font-size: var(--text-m);
  line-height: 1.5;
  overflow-wrap: anywhere;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.problem.error {
  color: var(--red);
  background: var(--red-bg);
  border-color: var(--red-line);
}

.problem p {
  margin: 0;
}

.paths {
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}

.paths code {
  font-family: var(--mono);
  font-size: var(--text-s);
}
</style>

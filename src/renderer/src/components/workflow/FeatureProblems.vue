<script setup lang="ts">
/**
 * Hinweise zum Basisordner über der Feature-Liste: Fehler gerahmt in Rot, ein
 * fehlender Ordner ruhig (ohne Features sagt es der leere Zustand), dazu die
 * Dateien, die sich nicht lesen ließen.
 */
import { computed } from 'vue'
import type { WorkflowSnapshot } from '../../../../shared/workflow/model'
import { useMessages } from '../../i18n'

const props = defineProps<{ snapshot: WorkflowSnapshot; missingInEmpty: boolean }>()

const t = useMessages()

const problem = computed(() => props.snapshot.problem)
const problemShown = computed(() => !!problem.value && !props.missingInEmpty)
const missing = computed(() => problem.value === 'missing')
const unreadableShown = computed(() => props.snapshot.unreadable.slice(0, 3))
const unreadableMore = computed(() => Math.max(0, props.snapshot.unreadable.length - 3))
</script>

<template>
  <p v-if="problemShown" class="problem" :class="{ error: !missing }" :role="missing ? 'status' : 'alert'">
    {{ t.workflow.features.rootProblem(snapshot.root, problem!) }}
    <template v-if="missing"> {{ t.workflow.features.missingRootHint }}</template>
  </p>
  <div v-if="snapshot.unreadable.length" class="problem error" role="alert">
    <p>{{ t.workflow.features.unreadableHead(snapshot.unreadable.length) }}</p>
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

<script setup lang="ts">
import { computed, ref, watch, shallowRef, triggerRef } from 'vue'
import { impactIndex, type ImpactNode } from '../../../../../shared/studio/impact-index'
import { markingTable } from '../../../../../shared/studio/marking-definition'
import { modelEvidence as de } from '../../../../../shared/i18n/de/model-evidence'
import { modelEvidence as en } from '../../../../../shared/i18n/en/model-evidence'
import { currentLanguage } from '../../../composables/use-i18n'
import type { ModelEntry } from '../../../studio/model-library'
import ModelEvidence from './ModelEvidence.vue'

const props = defineProps<{ environment: string; entries: ModelEntry[]; selected: string }>()
defineEmits<{ choose: [id: string] }>()
const t = computed(() => ({ de, en })[currentLanguage()].impact)
const denied = computed(() => new Set(props.entries.filter((row) => row.status === 'denied').map((row) => row.id)))
const index = shallowRef(impactIndex(props.environment, (id) => !denied.value.has(id)))
const expanded = ref(false)
const evidenceKey = ref(0)

watch(
  () => props.entries,
  (entries) => {
    index.value.replace(
      props.environment,
      'library',
      entries
        .filter((row) => !row.status)
        .map((row) => ({
          id: row.id,
          role: row.kind === 'test' ? 'checks' : 'uses',
          dependencies: row.dependsOn ?? []
        }))
    )
    index.value.replace(props.environment, 'evidence', [])
    evidenceKey.value++
    triggerRef(index)
  },
  { immediate: true }
)
function sources(kinds: ('code' | 'docs' | 'test')[]) {
  const nodes: ImpactNode[] = []
  for (const kind of kinds) {
    if (kind === 'code') continue
    nodes.push({
      id: 'source:' + kind,
      role: kind === 'docs' ? 'documents' : 'checks',
      dependencies: props.entries.some((e) => e.id === 'local:assignTarget' && !e.status)
        ? [markingTable.id, 'local:assignTarget']
        : [markingTable.id]
    })
  }
  index.value.replace(props.environment, 'evidence', nodes)
  triggerRef(index)
}
const affected = computed(() => {
  return index.value.affected(props.environment, props.selected)
})
const results = computed(() => {
  const labels = new Map(props.entries.filter((row) => !row.status).map((row) => [row.id, row.title]))
  return affected.value.items
    .filter((row) => row.id !== props.selected)
    .map(({ id, role }) => ({
      id,
      role,
      label: labels.get(id),
      source: id === 'source:docs' ? t.value.docs : t.value.test
    }))
})
const showsRule = computed(() =>
  affected.value.items.some((node) => node.id === markingTable.id || node.id === 'local:assignTarget')
)
const showSources = computed(() => expanded.value && showsRule.value)
watch(showSources, (visible) => {
  if (!visible) sources([])
})
</script>
<template>
  <details class="impact" @toggle="expanded = ($event.target as HTMLDetailsElement).open">
    <summary>{{ t.title }} · {{ results.length }}</summary>
    <p>{{ t.description }}</p>
    <p v-if="affected.gaps.length" role="status">{{ t.gap }}</p>
    <p v-else-if="!results.length">{{ t.empty }}</p>
    <ul v-if="results.length">
      <li v-for="row in results" :key="row.id">
        <small>{{ t[row.role] }}</small>
        <button type="button" class="button quiet" v-if="row.label" @click="$emit('choose', row.id)">
          {{ row.label }}
        </button>
        <span v-else>{{ row.source }}</span>
      </li>
    </ul>
    <ModelEvidence v-if="showSources" :key="evidenceKey" :environment="environment" @sources="sources" />
  </details>
</template>
<style scoped>
.impact {
  margin-block: 20px;
}
summary {
  cursor: pointer;
  font-weight: 600;
}
ul {
  padding: 0;
  list-style: none;
}
li {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  border-bottom: 1px solid var(--line);
  padding: 6px 0;
}
small {
  color: var(--muted);
  min-width: 9em;
}
button {
  white-space: normal;
  overflow-wrap: anywhere;
  text-align: start;
}
</style>

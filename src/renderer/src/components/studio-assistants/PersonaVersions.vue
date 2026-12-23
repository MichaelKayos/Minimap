<script setup lang="ts">
import { computed, ref } from 'vue'
import type { PersonaRevision } from '../../../../shared/contract/personas'
import { useMessages } from '../../composables/use-i18n'
import { usePersonasStore } from '../../stores/studio-assistants/personas'
import PersonaRestore from './PersonaRestore.vue'
import PersonaRange from './PersonaRange.vue'
import PersonaSources from './PersonaSources.vue'
const props = defineProps<{ history: PersonaRevision[] }>()
const store = usePersonasStore()
const t = useMessages()
const words = computed(() => t.value.studioAssistants.personas)
const left = ref(Math.max(0, props.history.length - 2))
const right = ref(props.history.length - 1)
const current = computed(() => props.history.at(-1))
const base = computed(() => props.history.findIndex((item) => item.id === current.value?.origin) + 1)
function fields(item: PersonaRevision) {
  const { name, role, goal, conditions } = item.profile
  return {
    name,
    role,
    goal,
    conditions,
    assumption: item.assumption,
    confidence: words.value.levels[item.confidence],
    rationale: item.rationale
  }
}
const sources = computed(() =>
  [left.value, right.value].map((index) => ({
    number: index + 1,
    evidence: store.versions[props.history[index]?.id ?? '']
  }))
)
const comparison = computed(() => {
  const a = props.history[left.value],
    b = props.history[right.value]
  if (!a || !b) return []
  const first = fields(a),
    second = fields(b)
  const keys = ['name', 'role', 'goal', 'conditions', 'assumption', 'confidence', 'rationale'] as const
  return keys
    .map((k) => ({
      label: words.value[k],
      before: first[k] || '—',
      after: second[k] || '—',
      changed: first[k] !== second[k]
    }))
    .sort((x, y) => Number(y.changed) - Number(x.changed))
})
</script>
<template>
  <section v-if="current" data-persona-active>
    <strong>{{ words.active }} · v{{ history.length }} · {{ words.levels[current.confidence] }}</strong>
    <small v-if="base">{{ words.base }} · v{{ base }}</small>
    <p v-if="current.assumption">{{ words.assumption }} · {{ current.assumption }}</p>
    <p v-if="current.rationale">{{ words.rationale }} · {{ current.rationale }}</p>
    <p v-if="store.selected?.evidenceLost" role="alert">{{ words.lost }}</p>
    <PersonaSources :value="store.versions[current.id]" />
  </section>
  <details v-if="history.length > 1">
    <summary data-persona-compare>{{ words.compare }}</summary>
    <PersonaRange v-model:left="left" v-model:right="right" :history="history" />
    <PersonaRestore :key="left" :revision="history[left]" :number="left + 1" />
    <div v-for="(row, side) in sources" :key="side">
      <strong>v{{ row.number }}</strong>
      <PersonaSources :value="row.evidence" />
    </div>
    <dl v-for="row in comparison" :key="row.label" :class="{ changed: row.changed }">
      <dt>{{ row.label }}</dt>
      <dd>v{{ left + 1 }} · {{ row.before }}</dd>
      <dd>v{{ right + 1 }} · {{ row.after }}</dd>
    </dl>
  </details>
</template>
<style scoped>
section {
  display: grid;
  gap: 4px;
}
small,
dt,
dl {
  color: var(--muted);
}
.changed {
  color: var(--text);
}
.changed dt {
  color: var(--accent);
}
dd,
p {
  margin: 0;
  white-space: pre-wrap;
  user-select: text;
}
summary {
  cursor: pointer;
}
</style>

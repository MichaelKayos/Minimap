<script setup lang="ts">
import { computed } from 'vue'
import type { PersonaEvidence } from '../../../../shared/contract/personas'
import { useMessages } from '../../composables/use-i18n'
import { usePersonasStore } from '../../stores/studio-assistants/personas'
import { useResearchPoolStore } from '../../stores/studio-assistants/research-pool'
const props = defineProps<{ value: PersonaEvidence | undefined; editing?: boolean }>()
const messages = useMessages()
const w = computed(() => messages.value.studioAssistants.personas)
const store = usePersonasStore()
const pool = useResearchPoolStore()
const local = computed(() => (props.editing ? store.local : undefined))
const rows = computed(() => {
  const ids = new Set(Object.keys(props.value?.links ?? {}))
  const persona = store.selected?.profile.id
  if (persona && props.editing) {
    for (const n of pool.notes) if (n.personaIds?.includes(persona)) ids.add(n.id)
  }
  const assigned = (ids?: string[]) => !props.editing || (persona && ids?.includes(persona))
  const notes = new Map(pool.notes.map((n) => [n.id, n]))
  return [...ids].map((id) => {
    const note = notes.get(id)
    const relation = props.value?.links[id]
    return {
      id,
      source: note?.source ?? w.value.missing,
      text: note?.text ?? id,
      missing: !note || !assigned(note.personaIds),
      relation: relation ?? '',
      label: relation ? w.value.relations[relation] : w.value.clear
    }
  })
})
function change(id: string, event: Event) {
  const target = event.target
  if (!store.local || !(target instanceof HTMLSelectElement)) return
  const value = target.value
  if (value === 'supports' || value === 'contradicts' || value === 'context') store.local.links[id] = value
  else delete store.local.links[id]
}
</script>
<template>
  <section class="evidence" data-persona-evidence>
    <strong>{{ w.sources }}</strong>
    <small v-if="!rows.length">{{ w.none }}</small>
    <details v-for="row in rows" :key="row.id">
      <summary :data-source-id="row.id">{{ row.source }} · {{ row.label }}</summary>
      <p>{{ row.text }}</p>
      <select
        v-if="local"
        data-persona-relation
        :aria-label="row.source"
        :value="row.relation"
        :disabled="store.pending"
        @change="change(row.id, $event)"
      >
        <option value="">{{ w.clear }}</option>
        <option v-for="(label, key) in w.relations" :key="key" :value="key" :disabled="row.missing">{{ label }}</option>
      </select>
    </details>
    <template v-if="local">
      <label
        >{{ w.assessment
        }}<textarea v-model="local.assessment" data-persona-assessment maxlength="4000" :disabled="store.pending" />
      </label>
      <label
        >{{ w.experiment
        }}<textarea v-model="local.experiment" data-persona-experiment maxlength="4000" :disabled="store.pending" />
      </label>
    </template>
    <template v-else>
      <p v-if="value?.assessment">{{ w.assessment }} · {{ value.assessment }}</p>
      <p v-if="value?.experiment">{{ w.experiment }} · {{ value.experiment }}</p>
    </template>
  </section>
</template>
<style scoped>
.evidence,
label {
  display: grid;
  min-width: 0;
  gap: 6px;
}
.evidence {
  margin-block: 10px;
  font-size: var(--text-s);
}
summary {
  cursor: pointer;
  color: var(--accent);
}
p {
  white-space: pre-wrap;
  user-select: text;
  margin: 4px 0;
}
</style>

<script setup lang="ts">
/**
 * Rückmeldungen eines Artefakts: neben der Seite oder, wenn der Platz nicht reicht, als Reiter der rechten
 * Seitenleiste (wie N6). Ein gewähltes Ziel (ID aus der Quelle, M3) öffnet das Eingabefeld.
 */
import { computed, ref, watch } from 'vue'
import { useModel } from './model'
import { t } from './texte'

const props = defineProps<{ id: string; accepted?: boolean }>()
const model = useModel()
const s = model.state
const notes = computed(() => s.notes.filter((n) => n.artifact === props.id))
const draft = ref('')
watch(
  () => s.selectedTarget,
  () => (draft.value = '')
)

function save(): void {
  if (!s.selectedTarget || !draft.value.trim()) return
  model.addNote(props.id, s.selectedTarget, draft.value.trim())
  draft.value = ''
  s.selectedTarget = null
}
</script>

<template>
  <aside class="artifact-notes">
    <h2>{{ t.artifact.notes(notes.length) }}</h2>
    <form v-if="s.selectedTarget && !accepted" class="new-note" @submit.prevent="save">
      <p class="muted">{{ t.artifact.target }}: <code>{{ s.selectedTarget }}</code></p>
      <textarea v-model="draft" rows="3" :aria-label="t.artifact.newNote" autofocus></textarea>
      <button type="submit" class="button small primary" :disabled="!draft.trim()">{{ t.artifact.save }}</button>
    </form>
    <ul>
      <li v-for="n in notes" :key="n.id" :class="{ current: s.selectedTarget === n.target }" @click="s.selectedTarget = n.target">
        <code>{{ n.target }}</code>
        <span class="note-state">{{ t.artifact.noteState[n.state] }}</span>
        <p>{{ n.text }}</p>
      </li>
    </ul>
  </aside>
</template>

<style scoped>
.artifact-notes {
  padding: 12px;
  overflow: auto;
}

h2 {
  margin: 0 0 8px;
  color: var(--muted);
  font-size: var(--text-s);
}

.muted {
  margin: 0;
  color: var(--muted);
}

.new-note {
  display: grid;
  gap: 6px;
  margin-bottom: 12px;
}

.new-note .button {
  justify-self: end;
}

ul {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  padding: 6px 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
}

li.current {
  border-color: var(--accent);
}

li p {
  margin: 4px 0 0;
}

.note-state {
  margin-left: 8px;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>

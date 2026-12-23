<script setup lang="ts">
import { computed, ref } from 'vue'
import { documentation, journey, model, revision, trail, waiting } from './ecs'

const props = defineProps<{ en: boolean; proposed: string }>()
defineEmits<{ edit: [] }>()
const l = (de: string, en: string) => (props.en ? en : de)
const actor = ref('')
const outcome = ref('')
const failure = ref('')
const excluded = ref('')
const question = ref('')
const approved = ref('')
const checks = computed(() => [
  { id: 'actor', text: l('Für wen ist die Funktion?', 'Who is this for?'), value: actor.value },
  { id: 'success', text: l('Woran erkennst du den Erfolg?', 'How do you recognize success?'), value: outcome.value },
  { id: 'failure', text: l('Was passiert im Fehlerfall?', 'What happens if it fails?'), value: failure.value },
  { id: 'scope', text: l('Was bleibt außerhalb des Auftrags?', 'What is out of scope?'), value: excluded.value }
])
const issues = computed(() => {
  const missing = checks.value.filter((x) => !x.value.trim()).map((x) => x.text)
  if (props.proposed !== model.value.idea)
    missing.push(l('Die geänderte Idee wurde noch nicht übernommen.', 'The new idea has not been applied.'))
  if (question.value.trim()) missing.push(question.value)
  if (waiting.value || trail.value.at(-1) !== 'workflow.run-ended')
    missing.push(l('Simulation bis zum Ende prüfen.', 'Finish the simulation.'))
  return missing
})
const request = computed(() => ({
  schema: 'minimap.studio.request/1',
  source: documentation.value,
  actor: actor.value,
  acceptance: [
    {
      id: 'success',
      when: model.value.event,
      expected: outcome.value,
      verify: 'replay-and-compare',
      steps: model.value.ids
    },
    {
      id: 'failure',
      when: 'failed-precondition',
      expected: failure.value,
      verify: 'fault-injection-and-review',
      steps: model.value.ids
    }
  ],
  exclusions: excluded.value,
  openQuestions: issues.value,
  evidence: { kind: 'simulation', events: trail.value },
  startAutomatically: false
}))
const signature = computed(() => JSON.stringify(request.value))
const ready = computed(() => !issues.value.length && approved.value === signature.value)
const json = computed(() => JSON.stringify({ ...request.value, status: ready.value ? 'reviewed' : 'draft' }, null, 2))
function download() {
  const url = URL.createObjectURL(new Blob([json.value], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'studio-' + revision.value + (ready.value ? '-auftrag' : '-entwurf') + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
</script>
<template>
  <div class="split brief">
    <div>
      <h2>{{ l('Auftrag vorbereiten', 'Prepare request') }}</h2>
      <p>{{ model.idea }}</p>
      <label
        >{{ checks[0]?.text
        }}<input v-model="actor" :placeholder="l('z. B. Produktdesignerin', 'e.g. product designer')"
      /></label>
      <label>{{ checks[1]?.text }}<textarea v-model="outcome" rows="2" /></label>
      <label>{{ checks[2]?.text }}<textarea v-model="failure" rows="2" /></label>
      <label>{{ checks[3]?.text }}<input v-model="excluded" /></label>
      <label>{{ l('Offene Entscheidung (optional)', 'Open decision (optional)') }}<input v-model="question" /></label>
    </div>
    <aside class="inspector">
      <span>{{ journey.length }} {{ l('Schritte', 'steps') }} · {{ l('Stand', 'Revision') }} {{ revision }}</span>
      <h2 aria-live="polite">
        {{
          issues.length
            ? l('Noch offen', 'Open issues') + ' · ' + issues.length
            : ready
              ? l('Geprüft', 'Reviewed')
              : l('Bereit zur Prüfung', 'Ready for review')
        }}
      </h2>
      <ul>
        <li v-for="(issue, i) in issues" :key="i">{{ issue }}</li>
      </ul>
      <div class="toolbar">
        <button class="button" @click="$emit('edit')">{{ l('Ablauf prüfen', 'Check flow') }}</button>
        <button class="button primary approve" :disabled="!!issues.length || ready" @click="approved = signature">
          {{ l('Auftrag bestätigen', 'Approve request') }}
        </button>
      </div>
      <button class="button download" @click="download">
        {{ ready ? l('Auftrag exportieren', 'Export request') : l('Entwurf exportieren', 'Export draft') }} · JSON ↓
      </button>
      <details>
        <summary>{{ l('Maschinenlesbarer Auftrag', 'Machine-readable request') }}</summary>
        <pre>{{ json }}</pre>
      </details>
    </aside>
  </div>
</template>
<style scoped>
.brief label {
  display: block;
  margin: 12px 0;
}
.brief input,
.brief textarea {
  display: block;
  width: 100%;
  margin-top: 5px;
}
</style>

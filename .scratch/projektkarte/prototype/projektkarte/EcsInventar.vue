<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { sources, siteUrl, snapshots, type Snapshot, invoke, revision } from './ecs'

const props = defineProps<{ en: boolean }>()
const emit = defineEmits<{ use: [] }>()
const l = (de: string, en: string) => (props.en ? en : de)
const branch = ref<Snapshot>('local')
const kinds = [
  ['runtime', 'Runtimes'],
  ['watcher', 'Watcher'],
  ['reactive', l('Vue-Reaktivität', 'Vue reactivity')],
  ['observer', 'Observer'],
  ['timer', 'Timer'],
  ['event', l('Abonnements', 'Subscriptions')]
]
const scope = ref('runtime')
const needle = ref('')
const index = ref(0)
const data = computed(() => sources(branch.value))
const matches = computed(() =>
  data.value.sites.filter(
    (site) => site.kind === scope.value && site.file.toLowerCase().includes(needle.value.toLowerCase())
  )
)
const selected = computed(() => matches.value[index.value])
watch([branch, scope, needle], () => {
  index.value = 0
})
function apply() {
  const item = selected.value
  if (!item || branch.value !== 'local') return
  invoke('edit', { revision: revision.value, [item.kind]: item.file })
  emit('use')
}
</script>
<template>
  <div class="toolbar">
    <select v-model="branch" aria-label="Git">
      <option value="local">Minimap · {{ snapshots.local.slice(0, 7) }}</option>
      <option value="branch">#288 · Events</option>
      <option value="access">#280 · Agent API</option>
      <option value="skills">#276 · Skills</option>
    </select>
    <input
      v-model="needle"
      type="search"
      :placeholder="l('Dateipfad filtern', 'Filter path')"
      :aria-label="l('Dateipfad', 'Path')"
    />
    <span
      >{{ data.files }}
      {{
        l(
          'Quelldateien · statische Analyse · Laufstatus unbekannt',
          'source files · static scan · runtime state unknown'
        )
      }}</span
    >
  </div>
  <div class="toolbar">
    <button v-for="[key, name] in kinds" :key="key" class="button" :aria-pressed="scope === key" @click="scope = key!">
      {{ name }} · {{ data.sites.filter((site) => site.kind === key).length }}
    </button>
  </div>
  <div class="split">
    <div>
      <strong>{{ matches.length }} {{ l('Dateien mit Hinweisen', 'Matching files') }}</strong>
      <div :key="scope + needle + branch" class="scroll">
        <button
          v-for="(site, i) in matches"
          :key="site.file"
          class="item"
          :aria-pressed="i === index"
          @click="index = i"
        >
          <code>{{ site.file }}</code>
        </button>
      </div>
    </div>
    <div v-if="selected" class="inspector">
      <h2>{{ selected.file.split('/').pop() }}</h2>
      <p>{{ selected.file }}</p>
      <p>
        {{
          selected.lines.length
            ? l('Fundstellen im Code', 'Code matches')
            : l('Dateiname oder registrierter Einstieg', 'File name or known entry point')
        }}
      </p>
      <div class="toolbar">
        <a
          v-for="line in selected.lines.length ? selected.lines : [1]"
          :key="line"
          :href="siteUrl(branch, selected.file, line)"
          target="_blank"
          rel="noopener"
          >L{{ line }} ↗</a
        >
      </div>
      <button v-if="branch === 'local' && ['runtime', 'watcher'].includes(scope)" class="button" @click="apply">
        {{ l('Im Entwurf zuordnen', 'Assign to draft') }}
      </button>
    </div>
  </div>
  <details>
    <summary>{{ l('Was wurde erfasst?', 'Scan coverage') }}</summary>
    <p>
      {{
        l(
          'Eine Zeile je Datei und Kategorie. Treffer umfassen Aufrufe, Typen und Adapter. Mehrfachnennungen sind möglich. Dynamische Registrierungen und externe Prozesse sind nicht vollständig ableitbar. Eine Zuordnung im Entwurf ist eine Annahme.',
          'One row per file and category. Includes calls, types and adapters. Dynamic registrations and external processes cannot be fully inferred. Draft assignments are assumptions.'
        )
      }}
    </p>
  </details>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { actionName, interfaces, invoke, model, operations, revision, type Operation } from './ecs'

const props = defineProps<{ en: boolean }>()
const l = (de: string, en: string) => (props.en ? en : de)
const op = ref<Operation>('inspect')
const face = ref<(typeof interfaces)[number]>('CLI')
const permission = ref<'none' | 'read' | 'edit'>('read')
const output = ref('')
const input = ref('{}')
const read = computed(() =>
  [
    'entries',
    'read',
    'list',
    'inspect',
    'events',
    'runtimes',
    'watchers',
    'document',
    'render',
    'propose',
    'package'
  ].includes(op.value)
)
const call = computed(() => actionName(face.value, op.value))
const example = computed(() => {
  if (face.value === 'MCP') return JSON.stringify({ name: call.value, arguments: parse() }, null, 2)
  if (face.value === 'CLI') return call.value + ' --json ' + JSON.stringify(input.value)
  return call.value + '(' + input.value + ')'
})
function parse(): unknown {
  try {
    return JSON.parse(input.value)
  } catch {
    return null
  }
}
function defaults() {
  if (['entries', 'create', 'read', 'update', 'delete'].includes(op.value)) {
    input.value = JSON.stringify({
      entity: 'Projektdatei',
      ...(['read', 'delete', 'update'].includes(op.value) ? { id: 1, revision: 1 } : {}),
      ...(['create', 'update'].includes(op.value) ? { name: 'Beispiel', values: ['README.md', '1', 'Nein'] } : {})
    })
    output.value = ''
    return
  }
  const idea = model.value.idea
  input.value = JSON.stringify(
    op.value === 'register'
      ? { revision: revision.value, block: { entity: 'Review', component: 'Kommentar', system: 'Befund vormerken' } }
      : op.value === 'edit'
        ? { revision: revision.value, ids: [20, 14, 40, 9, 12] }
        : op.value === 'copy'
          ? { idea, revision: revision.value }
          : op.value === 'propose'
            ? { idea }
            : {}
  )
  output.value = ''
}
watch(op, defaults)
watch([face, permission], () => {
  output.value = ''
})
function run() {
  const allowed = permission.value === 'edit' || (permission.value === 'read' && read.value)
  const result = invoke(op.value, parse(), allowed)
  output.value = JSON.stringify(result, null, 2)
}
</script>
<template>
  <div class="toolbar">
    <strong>{{ l('Katalogentwurf', 'Proposed catalog') }}</strong>
    <a href="https://github.com/MichaelKayos/Minimap/pull/280" target="_blank" rel="noopener">Agent API · #280 ↗</a>
    <span>{{ l('Lokale Simulation · keine registrierten Befehle', 'Local simulation · no registered commands') }}</span>
  </div>
  <div class="split">
    <div>
      <div class="toolbar">
        <button
          v-for="name in interfaces"
          :key="name"
          class="button"
          :aria-pressed="face === name"
          @click="face = name"
        >
          {{ name }}
        </button>
      </div>
      <div class="scroll">
        <button v-for="key in operations" :key="key" class="item" :aria-pressed="op === key" @click="op = key">
          <code>{{ actionName(face, key) }}</code>
        </button>
      </div>
    </div>
    <div class="inspector">
      <h2>{{ call }}</h2>
      <label
        >{{ l('Testfreigabe', 'Test access') }}
        <select v-model="permission">
          <option value="none">{{ l('Keine', 'None') }}</option>
          <option value="read">{{ l('Lesen', 'Read') }}</option>
          <option value="edit">{{ l('Entwurf ändern', 'Edit draft') }}</option>
        </select>
      </label>
      <label>{{ l('Eingabe', 'Input') }} · JSON<textarea v-model="input" rows="3" /></label>
      <pre>{{ example }}</pre>
      <div class="toolbar">
        <button class="button primary run" @click="run">{{ l('Aufruf simulieren', 'Simulate call') }}</button>
        <button class="button" @click="defaults">{{ l('Beispiel laden', 'Load example') }}</button>
      </div>
      <pre v-if="output" aria-live="polite">{{ output }}</pre>
    </div>
  </div>
</template>

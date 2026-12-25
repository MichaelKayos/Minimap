<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import ModalDialog from '@src/renderer/src/components/ui/ModalDialog.vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import EreignisWahl from './EreignisWahl.vue'
import { rightNames, workflows, type Autopilot } from './daten'
import { describe, eventOf } from './katalog'

const props = defineProps<{ item: Autopilot; existing: boolean; picking?: boolean }>()
const emit = defineEmits<{ close: []; save: [item: Autopilot]; remove: [] }>()
const draft = reactive<Autopilot>({ ...props.item, where: { ...props.item.where } })
const picking = ref(!!props.picking)
const event = computed(() => eventOf(draft.event))
const open = computed(() => event.value.fields.some((field) => !draft.where[field.key]))
const enabled = computed(() => props.existing && props.item.status !== 'off' && !props.item.proposedBy)
const title = computed(() => (props.existing ? props.item.name : 'Autopilot einrichten'))

function choose(name: string) {
  if (name !== draft.event) Object.assign(draft, { event: name, where: {} })
  picking.value = false
}
function save() {
  const { proposedBy: _proposed, ...item } = draft
  emit('save', { ...item, where: { ...draft.where }, status: enabled.value ? draft.status : 'waiting' })
}
</script>
<template>
  <ModalDialog class="modal-dialog form-dialog autopilot" aria-labelledby="autopilot-title" return-focus @close="$emit('close')">
    <header class="dialog-heading">
      <h1 id="autopilot-title">{{ title }}</h1>
      <span v-if="item.proposedBy" class="from">Vorschlag von {{ item.proposedBy }}</span>
    </header>
    <div class="content">
      <label class="field"><span class="caption">Name</span><input v-model="draft.name" /></label>

      <div class="field">
        <span class="caption">Startet bei</span>
        <button type="button" class="chosen" :aria-expanded="picking" @click="picking = !picking">
          <span>{{ describe(draft.event, draft.where) }}</span><AppIcon name="right" />
        </button>
        <EreignisWahl v-if="picking" :selected="draft.event" @choose="choose" />
        <template v-else>
          <label v-for="field in event.fields" :key="field.key" class="filter"
            ><span class="caption">{{ field.label }}</span>
            <select v-model="draft.where[field.key]">
              <option :value="undefined">Wählen</option>
              <option v-for="option in field.options" :key="option.value" :value="option.value">{{ option.label }}</option>
            </select></label
          >
        </template>
      </div>

      <div class="pair">
        <label class="field"
          ><span class="caption">Workflow</span>
          <select v-model="draft.workflow">
            <option v-for="name in workflows" :key="name">{{ name }}</option>
          </select></label
        >
        <label class="field"
          ><span class="caption">Gleichzeitig</span>
          <select v-model="draft.parallel">
            <option v-for="count in 4" :key="count" :value="count">{{ count }}</option>
          </select></label
        >
      </div>

      <section>
        <h2>Fertig, wenn</h2>
        <ul>
          <li v-for="rule in draft.finish" :key="rule">{{ rule }}</li>
        </ul>
      </section>
      <section>
        <h2>Darf ohne Rückfrage</h2>
        <ul>
          <li v-for="right in draft.rights" :key="right">{{ rightNames[right] }}</li>
        </ul>
      </section>
    </div>
    <footer class="dialog-actions">
      <button v-if="existing" type="button" class="button quiet remove" @click="$emit('remove')">
        {{ item.proposedBy ? 'Verwerfen' : 'Entfernen' }}
      </button>
      <button type="button" class="button" @click="$emit('close')">Abbrechen</button>
      <button type="button" class="button primary" :disabled="open || !draft.name.trim()" @click="save">
        {{ enabled ? 'Speichern' : 'Einschalten' }}
      </button>
    </footer>
  </ModalDialog>
</template>
<style scoped>
.autopilot {
  width: min(560px, calc(100vw - 32px));
}
.autopilot[open] {
  display: flex;
  flex-direction: column;
}
.content {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  overflow: auto;
}
.content .field {
  margin: 0;
}
.from {
  color: var(--muted);
  font-size: var(--text-m);
}
.chosen {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 34px;
  padding: 6px 8px;
  text-align: left;
  font: inherit;
  color: inherit;
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  cursor: pointer;
}
.chosen[aria-expanded='true'] :deep(svg) {
  transform: rotate(90deg);
}
.filter {
  display: grid;
  gap: 6px;
  margin-top: 4px;
}
.pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 120px;
  gap: 12px;
}
section h2 {
  margin: 0 0 4px;
}
ul {
  margin: 0;
  padding-left: 18px;
}
.remove {
  margin-right: auto;
}
</style>

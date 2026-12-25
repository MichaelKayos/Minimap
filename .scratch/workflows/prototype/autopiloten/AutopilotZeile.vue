<script setup lang="ts">
import { computed } from 'vue'
import SwitchButton from '@src/renderer/src/components/ui/SwitchButton.vue'
import type { Autopilot } from './daten'
import { describe } from './katalog'

const props = defineProps<{ item: Autopilot }>()
defineEmits<{ open: []; toggle: [on: boolean] }>()
const words = { waiting: 'wartet', running: 'läuft', 'needs-you': 'braucht dich', halted: 'angehalten', off: '' }
const status = computed(() => (props.item.proposedBy ? 'Vorschlag von ' + props.item.proposedBy : words[props.item.status]))
const tone = computed(() => (['running', 'needs-you'].includes(props.item.status) ? 'status-' + props.item.status : ''))
</script>
<template>
  <li class="row">
    <button type="button" class="open" @click="$emit('open')">
      <strong class="truncate">{{ item.name }}</strong>
      <span class="trigger">{{ describe(item.event, item.where) }}</span>
      <span v-if="item.proposedBy || item.status !== 'off'" class="state" :class="tone">
        <span v-if="tone" class="status-dot" aria-hidden="true"></span>
        <span class="status-word">{{ status }}</span>
        <span v-if="item.run" class="run">{{ item.run }}</span>
      </span>
    </button>
    <button v-if="item.proposedBy" type="button" class="button" @click="$emit('open')">Prüfen</button>
    <SwitchButton
      v-else
      :on="item.status !== 'off'"
      :label="item.status === 'off' ? 'Aus' : 'An'"
      :name="item.name"
      @toggle="$emit('toggle', $event)"
    />
  </li>
</template>
<style scoped>
.row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-right: 12px;
  border-bottom: 1px solid var(--line);
}
.row:last-child {
  border-bottom: 0;
}
.open {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
  gap: 2px 16px;
  padding: 12px 14px;
  text-align: left;
  color: inherit;
  background: transparent;
  border: 0;
  cursor: pointer;
}
.open:hover {
  background: var(--hover);
}
.trigger {
  color: var(--muted);
}
.state {
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  color: var(--muted);
  font-size: var(--text-m);
}
@container (max-width: 620px) {
  .open {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

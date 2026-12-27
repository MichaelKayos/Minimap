<script setup lang="ts">
import { computed } from 'vue'
import SwitchButton from '../../ui/SwitchButton.vue'
import { isOn, type Autopilot } from '../../../../../shared/workflows/autopilots/list'
import { stateLine } from '../../../workflows/autopilots/lines'
import { texts } from '../../../workflows/autopilots/texts'
import AutopilotLine from './AutopilotLine.vue'

// Eine Zeile der Autopiloten: Name, Auslöser, Zustand als Wort, Lauf und Schalter (workflows/76).
const props = defineProps<{
  name: string
  trigger: string
  state: Autopilot['state']
  reason?: Autopilot['reason'] | undefined
  /** Was hinter dem Zustandswort steht, etwa der Lauf und sein Grund. */
  details?: readonly string[] | undefined
  /** Ein Lauf braucht dich und lässt sich öffnen. */
  held?: boolean | undefined
  busy?: boolean | undefined
}>()
defineEmits<{ open: []; run: []; toggle: [on: boolean] }>()
const t = computed(texts)
const on = computed(() => isOn(props))
const tone = computed(() => (props.state === 'running' || props.state === 'needs-you' ? 'status-' + props.state : ''))
</script>
<template>
  <AutopilotLine :name="name" :trigger="trigger" :tone="tone" @open="$emit('open')">
    <template #state>
      <span v-if="tone" class="status-dot" aria-hidden="true"></span>
      <span class="status-word">{{ stateLine(props) }}</span>
      <span v-for="detail in details" :key="detail">{{ detail }}</span>
    </template>
    <button v-if="held" type="button" class="button" :aria-label="t.openRunNamed(name)" @click="$emit('run')">
      {{ t.openRun }}
    </button>
    <SwitchButton
      :on="on"
      :label="on ? t.on : t.off"
      state-word
      :name="name"
      :disabled="busy"
      @toggle="$emit('toggle', $event)"
    />
  </AutopilotLine>
</template>

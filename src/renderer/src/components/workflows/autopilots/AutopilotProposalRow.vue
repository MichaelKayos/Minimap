<script setup lang="ts">
import { computed } from 'vue'
import { texts } from '../../../workflows/autopilots/texts'
import AutopilotLine from './AutopilotLine.vue'

// Der Vorschlag eines Agenten (workflows/78): Er läuft nicht und hat darum keinen Schalter, nur „Prüfen“.
defineProps<{ name: string; trigger: string; proposer: string }>()
defineEmits<{ open: [] }>()
const t = computed(texts)
</script>
<template>
  <AutopilotLine :name="name" :trigger="trigger" @open="$emit('open')">
    <template #state>
      <span class="status-word">{{ t.proposedBy(proposer) }}</span>
    </template>
    <button type="button" class="button" :aria-label="t.reviewNamed(name)" @click="$emit('open')">
      {{ t.review }}
    </button>
  </AutopilotLine>
</template>

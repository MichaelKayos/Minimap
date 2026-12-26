<script setup lang="ts">
/** Wie lange etwas her ist. Die Dauer kommt vom Rechner, gezählt wird ab jetzt: Eine falsch gehende Uhr stört nicht. */
import { computed } from 'vue'
import { formatWait } from '../../../util/format'

const props = defineProps<{ ms: number }>()
const word = computed(() => {
  const now = Date.now()
  return formatWait(now - props.ms, now)
})
</script>

<template>
  <span>{{ word }}</span>
</template>

<script setup lang="ts">
/**
 * Der Name eines Eintrags unter „Werte“ und „Feste Werte“ (cli-aufrufe/10): bricht nach den Punkten eines Schlüssels
 * um, nur ein Stück, das allein nicht passt, auch im Wort.
 */
import { computed } from 'vue'
import { keyParts } from '../../settings/call-view'

const props = defineProps<{ name: string }>()
const parts = computed(() => keyParts(props.name))
</script>

<template>
  <code class="call-name"
    ><template v-for="(part, at) in parts" :key="at"><wbr v-if="at" />{{ part }}</template></code
  >
</template>

<style scoped>
.call-name {
  color: var(--muted);
  font: var(--text-s) / 1.4 var(--mono);
  overflow-wrap: break-word;
}
</style>

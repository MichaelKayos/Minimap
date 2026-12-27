<script setup lang="ts">
import { ref, watch } from 'vue'
const props = defineProps<{ active: boolean }>()
// Einmal geladene Editoren behalten ihren ungespeicherten Entwurf beim Wechsel.
const visited = ref(false)
watch(
  () => props.active,
  (active) => {
    if (active) visited.value = true
  },
  { immediate: true }
)
</script>
<template>
  <div v-if="visited" v-show="active"><slot /></div>
</template>

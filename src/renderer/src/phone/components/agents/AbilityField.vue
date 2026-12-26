<script setup lang="ts">
/** Die Fähigkeiten als Wörter mit Komma. Was gerade getippt wird, bleibt stehen, auch wenn daraus noch kein Wort wurde. */
import { ref, watch } from 'vue'
import { listed } from '../../agents/agent-fields'

const props = defineProps<{ label: string; abilities: string[] }>()
const emit = defineEmits<{ write: [abilities: string[]] }>()
const text = ref(props.abilities.join(', '))
watch(
  () => props.abilities,
  (next) => {
    if (next.join() !== listed(text.value).join()) text.value = next.join(', ')
  }
)
</script>

<template>
  <label
    ><h2>{{ label }}</h2>
    <input v-model="text" type="text" autocapitalize="off" autocomplete="off" @input="emit('write', listed(text))"
  /></label>
</template>

<style scoped>
input {
  width: 100%;
  box-sizing: border-box;
}
</style>

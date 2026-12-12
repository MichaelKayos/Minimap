<script setup lang="ts">
/**
 * Ein Satz mit Code-Stellen in Backticks (`codeParts`): Text bleibt Text, jede
 * Code-Stelle geht an den Slot. Das `<code>` steht im Slot des Aufrufers, damit
 * dessen Stile (scoped) dafür gelten; selbst rendert die Komponente kein Element.
 */
import { computed } from 'vue'
import { codeParts } from '../../workflow/config-form'

const props = defineProps<{ text: string }>()
defineSlots<{ default(props: { text: string }): unknown }>()

const parts = computed(() => codeParts(props.text))
</script>

<template>
  <template v-for="(part, index) in parts" :key="index"
    ><slot v-if="part.code" :text="part.text" /><template v-else>{{ part.text }}</template></template
  >
</template>

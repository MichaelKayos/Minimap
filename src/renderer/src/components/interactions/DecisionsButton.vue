<script setup lang="ts">
/**
 * „Entscheidungen“ in der Leiste über dem Raster (agent-driven-interactions/04), als Beitrag der Erweiterung
 * Interaktionsseiten (`overviewButtons`): nur da, wenn die Umgebung Custom-Fragen hat, die Zahl nur mit offenen.
 * Wie die Knöpfe des Kerns daneben meldet er die Seite mit `list`; `OverviewTop.vue` reicht sie weiter.
 */
import { useMessages } from '../../composables/use-i18n'
import type { SimplePage } from '../../frame/pages'
import { useInteractionsStore } from '../../stores/interactions'
import AppIcon from '../ui/AppIcon.vue'

const emit = defineEmits<{ list: [kind: SimplePage] }>()

const interactions = useInteractionsStore()
const t = useMessages()
</script>

<template>
  <button v-if="interactions.items.length" type="button" class="button" @click="emit('list', 'decisions')">
    <AppIcon name="chat" /> {{ t.interactions.open(interactions.open) }}
  </button>
</template>

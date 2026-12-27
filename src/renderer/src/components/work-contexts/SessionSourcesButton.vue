<script setup lang="ts">
/** Öffnet die Wissensquellen einer ausdrücklich gewählten Session (M15, Ticket 63). */
import { ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import SessionSources from './SessionSources.vue'

const t = useMessages()
const open = ref(false)
</script>

<template>
  <button type="button" class="button small sources" @click="open = true">
    {{ t.workContextSources.title }}
  </button>
  <SessionSources v-if="open" @close="open = false" />
</template>

<style scoped>
.sources {
  justify-self: start;
}
</style>

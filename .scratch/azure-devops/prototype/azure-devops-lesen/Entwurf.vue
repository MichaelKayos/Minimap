<script setup lang="ts">
/** Der Hauptbereich neben der Seitenleiste: die Seite „Azure DevOps“ oder die PR-Ansicht. */
import { computed } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import AzureSeite from './AzureSeite.vue'
import AzurePrSeite from './AzurePrSeite.vue'

const { state } = useClickdummy()
const pulls = computed(() => state.value.startsWith('pr'))
</script>

<template>
  <main class="area"><AzurePrSeite v-if="pulls" /><AzureSeite v-else /></main>
</template>

<style scoped>
.area {
  container-type: inline-size;
  display: grid;
  grid-template-rows: minmax(0, 1fr);
  height: 100vh;
  background: var(--base);
}
</style>

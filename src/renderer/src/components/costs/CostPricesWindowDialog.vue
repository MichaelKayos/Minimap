<script setup lang="ts">
/**
 * Die Dialoge der Kosten im Fenster einer Umgebung, wenn `dialogs.open` sie nennt: „Preise konfigurieren“
 * (kosten/08) und „Bezeichnung ändern“ (kosten/09); sie laden erst beim ersten Öffnen. Liegt in
 * `EnvironmentDialogs.vue` bei den anderen Dialogen des Fensters.
 */
import { computed, defineAsyncComponent } from 'vue'
import { useDialogsStore } from '../../stores/dialogs'

const CostPricesDialog = defineAsyncComponent(() => import('./CostPricesDialog.vue'))
const CostMachineDialog = defineAsyncComponent(() => import('./CostMachineDialog.vue'))

const dialogs = useDialogsStore()
const open = computed(() => (dialogs.open?.kind === 'cost-prices' ? dialogs.open : undefined))
</script>

<template>
  <CostPricesDialog v-if="open" :model="open.model" @close="dialogs.close('cost-prices')" />
  <CostMachineDialog v-else-if="dialogs.open?.kind === 'cost-machine'" @close="dialogs.close('cost-machine')" />
</template>

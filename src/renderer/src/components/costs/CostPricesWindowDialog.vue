<script setup lang="ts">
/**
 * „Preise konfigurieren“ im Fenster einer Umgebung (kosten/08), wenn `dialogs.open` ihn nennt; der Dialog lädt
 * erst beim ersten Öffnen. Liegt in `EnvironmentDialogs.vue` bei den anderen Dialogen des Fensters.
 */
import { computed, defineAsyncComponent } from 'vue'
import { useDialogsStore } from '../../stores/dialogs'

const CostPricesDialog = defineAsyncComponent(() => import('./CostPricesDialog.vue'))

const dialogs = useDialogsStore()
const open = computed(() => (dialogs.open?.kind === 'cost-prices' ? dialogs.open : undefined))
</script>

<template>
  <CostPricesDialog v-if="open" :model="open.model" @close="dialogs.close('cost-prices')" />
</template>

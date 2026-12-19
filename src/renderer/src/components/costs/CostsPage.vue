<script setup lang="ts">
/**
 * Die Kostenseiten (kosten/06, 07): ohne Umfang die Übersicht „Kosten“, sonst die Seite eines
 * Epics, Features, Tickets, einer Session oder „Ohne Ticket“ (`scope` der Ansicht). Beim
 * Erscheinen meldet sich die Seite beim Store an, beim Verlassen ab; ein Wechsel des Umfangs
 * bleibt angemeldet. Jeder Umfang zeichnet seine Seite neu, damit die Überschrift den Fokus
 * bekommt (`CostsHead` meldet sie, `MainPages.vue` setzt den Fokus); ein neuer Stand behält dagegen Fokus und Scrollstand, denn Knöpfe und
 * Zeilen bleiben dieselben.
 */
import { computed, onBeforeUnmount, onMounted, watch, type Component } from 'vue'
import { scopeKey } from '../../costs/scope'
import type { CostScope } from '../../frame/pages'
import { useCostsStore } from '../../stores/costs'
import { useViewStore } from '../../stores/view'
import CostEpicPage from './CostEpicPage.vue'
import CostFeaturePage from './CostFeaturePage.vue'
import CostOverviewPage from './CostOverviewPage.vue'
import CostSessionPage from './CostSessionPage.vue'
import CostTicketPage from './CostTicketPage.vue'
import CostWithoutTicketPage from './CostWithoutTicketPage.vue'

const emit = defineEmits<{ back: [] }>()

const store = useCostsStore()
const view = useViewStore()

onMounted(() => store.open())
onBeforeUnmount(() => store.close())

/** Je Umfang seine Seite. */
const PAGES: Record<CostScope['kind'], Component> = {
  epic: CostEpicPage,
  feature: CostFeaturePage,
  ticket: CostTicketPage,
  session: CostSessionPage,
  'without-ticket': CostWithoutTicketPage
}

const scope = computed(() => (view.view.kind === 'costs' ? view.view.scope : undefined))
// Der Hinweis zum Export gehört zur Seite, auf der man exportierte.
watch(
  () => scopeKey(scope.value),
  () => {
    store.exportNotice = undefined
    store.teamNotice = undefined
  }
)
</script>

<template>
  <component :is="PAGES[scope.kind]" v-if="scope" :key="scopeKey(scope)" :scope="scope" @back="emit('back')" />
  <CostOverviewPage v-else @back="emit('back')" />
</template>

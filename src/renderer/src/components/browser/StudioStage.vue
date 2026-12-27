<script setup lang="ts">
/**
 * Was auf der Bühne des Studios steht (design-studio/09): die Seite des Tabs,
 * eine Fehlerfläche oder, am Designsystem ohne Musterseite, „Musterseite
 * fehlt“ (design-systems/07, D29). Immer nur eines davon, oder nichts bei
 * einem leeren Tab.
 */
import { computed } from 'vue'
import { addressOf } from '../../../../shared/browser'
import { surfaceOf, type BrowserTab } from '../../browser/tabs'
import { useBrowserTabsStore } from '../../stores/browser-tabs'
import { useStudioDesignSystemTabStore } from '../../stores/studio-design-system-tab'
import StudioSpecimenMissing from '../studio/StudioSpecimenMissing.vue'
import GuestProblem from './GuestProblem.vue'
import GuestSurface from './GuestSurface.vue'
import NoteMarkers from './NoteMarkers.vue'

const props = defineProps<{ tab: BrowserTab; hidden: boolean }>()
const emit = defineEmits<{ changeAddress: [] }>()
const store = useBrowserTabsStore()
const designSystem = useStudioDesignSystemTabStore()

const surface = computed(() => (store.active ? surfaceOf(store.active) : undefined))
const specimenMissing = computed(() => designSystem.missing(surface.value === 'guest'))
const address = computed(() => store.active?.rejected ?? (store.active?.source ? addressOf(store.active.source) : ''))
</script>

<template>
  <StudioSpecimenMissing v-if="specimenMissing" />
  <GuestSurface v-else-if="surface === 'guest'" :tab-id="tab.id" :hidden="props.hidden" :viewport="tab.viewport"
    ><template #markers="{ page }"><NoteMarkers :page="page" /></template
  ></GuestSurface>
  <GuestProblem
    v-else-if="surface && surface !== 'blank'"
    :surface="surface"
    :address="address"
    @reload="store.reload()"
    @close="store.closeTab(tab.id)"
    @change-address="emit('changeAddress')"
  />
</template>

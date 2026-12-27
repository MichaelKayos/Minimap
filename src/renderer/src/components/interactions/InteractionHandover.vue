<script setup lang="ts">
/**
 * „Übergeben …“ im Kopf einer offenen Frage (agent-driven-interactions/21, Q29): öffnet die Übergabe an einen Agenten
 * der Inbox (`InteractionHandoverDialog`). Wie die Versionshistorie nur bei Bausteinen im App-Rahmen: Über der Fläche
 * eines Gastes liegt nichts aus der App.
 */
import { computed, ref } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import InteractionHandoverDialog from './InteractionHandoverDialog.vue'

const props = defineProps<{ item: FrameItem }>()

const t = useMessages()
const shown = ref(false)
const open = computed(() => !!props.item.block && (props.item.state === 'pending' || props.item.state === 'published'))
</script>

<template>
  <button
    v-if="open"
    type="button"
    class="button quiet"
    aria-haspopup="dialog"
    data-test="handover-open"
    @click="shown = true"
  >
    {{ t.interactions.handover.open }}
  </button>
  <InteractionHandoverDialog v-if="shown" :item="item" @close="shown = false" />
</template>

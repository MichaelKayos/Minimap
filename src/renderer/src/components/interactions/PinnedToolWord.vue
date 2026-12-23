<script setup lang="ts">
/** Das Wort „Werkzeug“ in der Liste für ein gespeichertes Werkzeug (agent-driven-interactions/23, Q69). */
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import { useInteractionPinsStore } from '../../stores/interaction-pins'

defineProps<{ item: FrameItem }>()

const t = useMessages()
const pins = useInteractionPinsStore()
</script>

<template>
  <span v-if="pins.kinds[item.interactionId] === 'tool'" data-test="pinned-tool">
    · {{ t.interactions.library.tool }}</span
  >
</template>

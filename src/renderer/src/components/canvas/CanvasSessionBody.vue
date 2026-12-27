<script setup lang="ts">
/**
 * Ein Textknoten mit Sessionbezug (whiteboard-canvas/04): Titel und Statuswort der Session. Die Karte
 * liest nur die Liste der Sessions; sie startet, verbindet und beendet nichts.
 */
import { useSessionSource } from '../../composables/use-canvas-source'
import { useMessages } from '../../composables/use-i18n'
import CanvasSourceCard from './CanvasSourceCard.vue'

const props = defineProps<{ id: string }>()
const t = useMessages()
const source = useSessionSource(() => props.id)
</script>

<template>
  <CanvasSourceCard
    :kind="t.canvasSources.session"
    :title="source.title.value"
    :status="source.statusWord.value"
    :state="source.stateWord.value"
    :open-title="t.canvasSources.openSession(source.title.value)"
    :can-open="source.state.value.kind === 'found'"
    @open="source.open()"
  />
</template>

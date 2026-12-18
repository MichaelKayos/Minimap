<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import { useManualStore } from '../../stores/manual'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ article: 'sessions' | 'first' | 'move' }>()
const t = useMessages()
const manual = useManualStore()

function open(event: MouseEvent) {
  // Auch bei einem Mausklick ohne automatischen Fokus führt Zurück zu diesem Knopf.
  if (event.currentTarget instanceof HTMLButtonElement) event.currentTarget.focus({ preventScroll: true })
  manual.open(props.article)
}
</script>

<template>
  <button
    type="button"
    class="icon-button"
    :aria-label="t.manual.help[article]"
    :title="t.manual.help[article]"
    @click="open"
  >
    <AppIcon name="help" />
  </button>
</template>

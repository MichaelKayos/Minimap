<script setup lang="ts">
import { computed } from 'vue'
import { renameBlock, type Session } from '../../../shared/session'
import { useTerminalsStore } from '../stores/terminals'

/** ✎ auf der Kachel und in der Kopfzeile. Gesperrt sagt der Hinweis, warum. */
const props = defineProps<{ session: Session }>()

const terminals = useTerminalsStore()
const blocked = computed(() => renameBlock(props.session))
</script>

<template>
  <!--
    Nur „aria-disabled“: So zeigt auch der gesperrte Knopf seinen Hinweis. Klick
    und Tasten gehen nicht weiter an die Kachel.
  -->
  <button
    type="button"
    class="button rename"
    :aria-disabled="!!blocked"
    :aria-label="blocked ? `Umbenennen: ${blocked}` : 'Umbenennen'"
    :title="blocked ?? 'Umbenennen'"
    @click.stop="terminals.openRename(session)"
    @keydown.enter.stop
    @keydown.space.stop
  >
    ✎
  </button>
</template>

<style scoped>
.rename {
  flex-shrink: 0;
  padding: 0 6px;
}

.rename[aria-disabled='true'] {
  opacity: 0.4;
  cursor: default;
}
</style>

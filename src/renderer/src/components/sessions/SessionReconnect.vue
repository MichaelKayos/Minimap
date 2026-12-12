<script setup lang="ts">
import type { SessionId } from '../../../../shared/brands'
import { m } from '../../composables/use-i18n'
import { useTerminalsStore } from '../../stores/terminals'
import TileSurface from './TileSurface.vue'

/** Die gleiche Aktion in Kachel und Feld, solange der Helfer gesperrt ist. */
defineProps<{ sessionId: SessionId }>()
const terminals = useTerminalsStore()
</script>

<template>
  <TileSurface :text="m().environment.shell.lost" retry reconnect @retry="terminals.retryAttach(sessionId)" />
</template>

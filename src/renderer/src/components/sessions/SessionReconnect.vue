<script setup lang="ts">
import { m } from '../../composables/use-i18n'
import TileSurface from './TileSurface.vue'

/** Die gleiche Aktion in Kachel und Feld, solange der Helfer gesperrt ist. */
const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <TileSurface :text="m().environment.shell.lost" retry reconnect @retry="emit('retry')" />
</template>

<script setup lang="ts">
/** „Speichern …“ auf der Planungsfläche (D16): der Diff aller Dateien, die die gesammelten Züge ändern. */
import { computed } from 'vue'
import { useReleasePlanningStore } from '../../../stores/release-planning'
import { heldText } from '../../../workflow/releases-view'
import ReleaseDiffDialog from './ReleaseDiffDialog.vue'

const emit = defineEmits<{ close: [] }>()

const planning = useReleasePlanningStore()
const held = computed(() => heldText(planning.held))
</script>

<template>
  <ReleaseDiffDialog :write="{ changes: planning.changes }" :held="held" @close="emit('close')" />
</template>

<script setup lang="ts">
/** „Speichern …“ auf der Seite eines Releases (D8): der Diff seiner Datei mit allen Eingaben. */
import { computed } from 'vue'
import { useReleaseEditsStore } from '../../../stores/release-edits'
import ReleaseDiffDialog from './ReleaseDiffDialog.vue'

const props = defineProps<{ fileName: string }>()
const emit = defineEmits<{ close: [] }>()

const edits = useReleaseEditsStore()
const write = computed(() => ({ changes: edits.changesOf(props.fileName) }))
</script>

<template>
  <ReleaseDiffDialog :write="write" @close="emit('close')" />
</template>

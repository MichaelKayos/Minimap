<script setup lang="ts">
/**
 * „Entwurf erzeugen“ und „Neu erzeugen …“ (D20): der Diff des Abschnitts `## Release Notes`, auch an einem
 * veröffentlichten Release (Festlegung 12). Schreibt nur ihn; Eingaben auf der Seite bleiben ungespeichert.
 */
import { computed } from 'vue'
import { releaseNotesChange } from '../../../../../shared/releases/notes-draft'
import { useMessages } from '../../../composables/use-i18n'
import { useReleaseSource } from '../../../composables/use-release-source'
import { useReleasesStore } from '../../../stores/releases'
import ReleaseDiffDialog from './ReleaseDiffDialog.vue'

const props = defineProps<{ fileName: string }>()
const emit = defineEmits<{ close: [] }>()

const releases = useReleasesStore()
const source = useReleaseSource()
const t = useMessages()
const words = computed(() => t.value.workflow.releases.notes)

const write = computed(() => ({
  changes: source.value ? releaseNotesChange(releases.fileOf(props.fileName), source.value, words.value) : []
}))
</script>

<template>
  <ReleaseDiffDialog :write="write" :title="words.tab" @close="emit('close')" />
</template>

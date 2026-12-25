<script setup lang="ts">
/** Die Releases der gewählten Liste: die offenen als Planungsfläche, die abgeschlossenen mit den ungültigen Dateien davor. */
import type { ReleaseList } from '../../../frame/pages'
import { useReleasesStore } from '../../../stores/releases'
import type { ReleaseSource } from '../../../workflow/releases-view'
import ClosedReleases from './ClosedReleases.vue'
import InvalidReleases from './InvalidReleases.vue'
import PlanningSurface from './PlanningSurface.vue'

defineProps<{ list: ReleaseList; source: ReleaseSource }>()

const releases = useReleasesStore()
</script>

<template>
  <PlanningSurface v-if="list === 'open'" :source="source" />
  <template v-else>
    <InvalidReleases v-if="releases.lists.invalid.length" :files="releases.lists.invalid" />
    <ClosedReleases v-if="releases.lists.closed.length" :releases="releases.lists.closed" :source="source" />
  </template>
</template>

<script setup lang="ts">
// Eine Ordnerzeile des Reiters „Umgebung“: der Ordner der Session mit übergeordnetem Pfad oder ein übriger Worktree
// mit Branch; öffnet ihn im Dateibaum, außerhalb der Umgebung gesperrt (native-agent-sessions/57).
import { Folder, GitBranch } from '@lucide/vue'
import type { NativeEnvironmentView } from '../../composables/use-native-environment'

defineProps<{
  place: { path: string; name: string; parent?: string; branch?: string | null }
  row: 'folder' | 'worktree'
  actions: NativeEnvironmentView['actions']
}>()
</script>

<template>
  <li>
    <button
      type="button"
      class="row"
      :data-row="row"
      :disabled="!actions.canReveal(place.path)"
      :title="place.branch ?? place.path"
      @click="actions.revealFolder(place.path)"
    >
      <Folder :size="15" aria-hidden="true" /><span class="name truncate" dir="auto"
        >{{ place.name }}<span v-if="place.parent !== undefined" class="parent"> · {{ place.parent }}</span></span
      ><span v-if="place.branch" class="end truncate branch" dir="auto"
        ><GitBranch :size="12" aria-hidden="true" /><span class="truncate">{{ place.branch }}</span></span
      >
    </button>
  </li>
</template>

<style scoped src="./native-environment.css"></style>
<style scoped>
.branch {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 50%;
  min-width: 0;
}
.branch svg {
  flex: none;
}
.branch > .truncate {
  min-width: 0;
}
</style>

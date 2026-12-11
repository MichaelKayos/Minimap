<script setup lang="ts">
/**
 * Was im Worktree passiert ist, unter seinem Raster (worktree-management/16):
 * die Commits seines Branches seit der Abzweigung, die dort committeten
 * Dateien und die offenen Änderungen. Beim Hauptordner (Q29) nur die offenen
 * Änderungen: Er hat keine Basis. Ohne Basis oder bei „fehlt“ entfallen die
 * Teile, die es dann nicht gibt. Gelesen wird beim Öffnen und bei jeder
 * Meldung eines Beobachters (`use-worktree-details.ts`).
 */
import { computed } from 'vue'
import { pathPlatformFor } from '../../../../shared/path-containment'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useWorktreeDetails } from '../../composables/use-worktree-details'
import { committedRows, uncommittedRows, type FileRow } from '../../sessions/worktree-details'
import { useWorktreeDetailsStore } from '../../stores/worktree-details'
import { useWorktreesStore } from '../../stores/worktrees'
import WorktreeCommitList from './WorktreeCommitList.vue'
import WorktreeFileList from './WorktreeFileList.vue'
import './worktree-details.css'

const props = defineProps<{
  /** Der Worktree, wie Git ihn nennt; `null` der Hauptordner. */
  path: string | null
  environmentPath: string
  /** Die Übersicht ist verborgen (Vollbild, Seite): Dann liest sie nicht. */
  hidden: boolean
}>()

const t = useMessages()
const store = useWorktreeDetailsStore()
const worktrees = useWorktreesStore()
const words = computed(() => t.value.environment.worktree.details)

useWorktreeDetails(() => ({ path: props.path, hidden: props.hidden }))

const read = computed(() => store.readOf(props.path))
const details = computed(() => (read.value?.kind === 'read' ? read.value.details : undefined))
const view = computed(() => worktrees.worktrees.find((one) => one.path === props.path))
/** Commits und Dateien nur bei einem Worktree mit Basis. */
const ranged = computed(() => props.path !== null && !!view.value?.base)
const missing = computed(() => view.value?.state?.kind === 'missing')
const place = computed(() => ({
  environmentPath: props.environmentPath,
  worktree: props.path,
  platform: pathPlatformFor(api.host.id)
}))
const committed = computed(() => details.value?.files && committedRows(details.value.files, place.value))
const uncommitted = computed(
  () => details.value?.uncommitted && uncommittedRows(details.value.uncommitted, place.value)
)

function open(row: FileRow): void {
  if (row.target) void store.openFile(row.target)
}
</script>

<template>
  <div class="worktree-details">
    <p v-if="!read || read.kind === 'reading'" class="reading" role="status">
      <span class="spinner" aria-hidden="true"></span>{{ words.reading }}
    </p>
    <p v-else-if="read.kind === 'failed'" class="failed" role="alert">{{ words.failed[read.reason] }}</p>
    <template v-else-if="details">
      <WorktreeCommitList
        v-if="ranged"
        :commits="details.commits ?? undefined"
        :total="details.ahead ?? details.commits?.length ?? 0"
      />
      <WorktreeFileList
        v-if="ranged"
        :heading="words.files"
        :rows="committed ?? undefined"
        :total="details.fileCount"
        @open="open"
      />
      <WorktreeFileList
        v-if="!missing"
        :heading="words.uncommitted"
        :rows="uncommitted ?? undefined"
        :total="details.uncommitted?.length ?? 0"
        @open="open"
      />
    </template>
  </div>
</template>

<style scoped>
.reading {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Der Kreis selbst: `.spinner` in styles/utilities.css. */
.spinner {
  width: 12px;
  height: 12px;
  box-sizing: border-box;
}

.failed {
  color: var(--red);
}
</style>

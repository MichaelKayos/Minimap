<script setup lang="ts">
/**
 * Eine Liste von Dateien in der Ansicht eines Worktrees (worktree-management/16):
 * „Geänderte Dateien“ oder „Offene Änderungen“, mit der Zahl in der Überschrift
 * und je Datei einer Zeile (WorktreeFileRow.vue).
 */
import { useMessages } from '../../composables/use-i18n'
import { SHOWN_FILES, type FileRow } from '../../sessions/worktree-details'
import WorktreeFileRow from './WorktreeFileRow.vue'
import WorktreeListSection from './WorktreeListSection.vue'

defineProps<{
  heading: string
  /** `undefined`: Git sagte dazu nichts Lesbares. */
  rows: FileRow[] | undefined
  /** Wie viele es insgesamt sind, auch über der Grenze des Hauptprozesses. */
  total: number
}>()
const emit = defineEmits<{ open: [row: FileRow] }>()

const t = useMessages()
</script>

<template>
  <WorktreeListSection
    class="worktree-files"
    :heading="heading"
    :items="rows"
    :total="total"
    :cap="SHOWN_FILES"
    :empty="t.environment.worktree.details.noChanges"
  >
    <template #item="{ item: row }">
      <WorktreeFileRow :row="row" @open="emit('open', row)" />
    </template>
  </WorktreeListSection>
</template>

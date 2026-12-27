<script setup lang="ts">
/**
 * Eine Liste von Dateien in der Ansicht eines Worktrees (worktree-management/16):
 * „Geänderte Dateien“ oder „Offene Änderungen“, mit der Zahl in der Überschrift,
 * einem Suchfeld, sobald sie Einträge hat (30, Q54), und je Datei einer Zeile
 * (WorktreeFileRow.vue). Kommt man aus dem Diff einer Datei zurück, hat sie den Fokus.
 */
import { computed, ref, useTemplateRef, type ComponentPublicInstance } from 'vue'
import type { WorktreeComparison } from '../../../../shared/git/worktree-diff'
import { useMessages } from '../../composables/use-i18n'
import { useReturnFocus } from '../../composables/use-return-focus'
import { filteredFiles, SHOWN_FILES, type ListedFile, type Place } from '../../sessions/worktree-details'
import { useWorktreeFilesStore } from '../../stores/worktree-files'
import WorktreeFileRow from './WorktreeFileRow.vue'
import WorktreeListSection from './WorktreeListSection.vue'

const props = defineProps<{
  section: 'files' | 'uncommitted'
  heading: string
  /** `undefined`: Git sagte dazu nichts Lesbares. */
  list: readonly ListedFile[] | undefined
  place: Place
  /** Wie viele es insgesamt sind, auch über der Grenze des Hauptprozesses. */
  total: number
  /** Die Ansicht ist verborgen, etwa hinter dem Diff. */
  hidden: boolean
}>()

const t = useMessages()
const words = computed(() => t.value.environment.worktree.details)
const files = useWorktreeFilesStore()
const root = useTemplateRef<ComponentPublicInstance>('root')
const limit = ref(SHOWN_FILES)

const filtering = computed(() => files.filters[props.section].trim() !== '')
const shown = computed(() => props.list && filteredFiles(props.list, files.filters[props.section]))
const comparison = computed<WorktreeComparison>(() => ({ kind: props.section === 'files' ? 'branch' : 'uncommitted' }))

/** Esc leert zuerst das Feld; erst im leeren geht Esc weiter, etwa an den Statusfilter der Sessions. */
function clearFilter(event: KeyboardEvent): void {
  if (!files.filters[props.section]) return
  files.filters[props.section] = ''
  event.preventDefault()
}

// Ist die Datei weggefiltert oder die Liste zugeklappt, geht der Fokus auf ihre Überschrift.
useReturnFocus({
  root: () => root.value?.$el,
  hidden: () => props.hidden,
  owns: ({ worktree, comparison: { kind }, path }) =>
    worktree === props.place.worktree &&
    kind === comparison.value.kind &&
    !!props.list?.some((file) => file.path === path),
  rows: () => shown.value ?? [],
  limit,
  fallback: (element) => [element.querySelector<HTMLElement>('.section-toggle')]
})
</script>

<template>
  <WorktreeListSection
    ref="root"
    v-model:limit="limit"
    class="worktree-files"
    :section="section"
    :heading="heading"
    :items="shown"
    :total="filtering ? (shown?.length ?? 0) : total"
    :unfiltered="total"
    :empty="filtering ? words.noMatches : words.noChanges"
  >
    <template v-if="filtering && shown" #count>{{ words.matches(shown.length, total) }}</template>
    <template v-if="list?.length" #filter>
      <span class="search-field">
        <input
          v-model="files.filters[section]"
          type="search"
          class="search"
          :placeholder="words.filter"
          :aria-label="words.filterOf(heading)"
          @keydown.esc="clearFilter"
        />
      </span>
    </template>
    <template #item="{ item: file }">
      <WorktreeFileRow :file="file" :place="place" :comparison="comparison" />
    </template>
  </WorktreeListSection>
</template>

<style scoped>
/* So breit wie die Suche des Boards (BoardFilters.vue). */
.search-field {
  display: flex;
  max-width: 300px;
  margin: 2px 8px 6px;
}

.search {
  width: 100%;
}
</style>

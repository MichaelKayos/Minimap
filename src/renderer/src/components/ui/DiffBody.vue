<script setup lang="ts">
/**
 * Der Inhalt eines Diff-Feldes unter seiner Kopfzeile, für die Git-Leiste
 * (git/06) und die Ansicht eines Worktrees (worktree-management/30): „Wird
 * geladen“, die Zeilen (DiffTable.vue) oder ein kurzes Wort, wenn es keine gibt. Mit `fold` (der Skill-Dialog,
 * workflows/32) faltet ein Diff mit allen Zeilen lange gleiche Läufe, lässt eine Spalte der Nummern ohne Zahl weg
 * und rollt die erste Änderung in Sicht.
 */
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { foldDiff, numberedSides } from '../../git-bar/diff-fold'
import type { DiffView } from '../../../../shared/git/diff-lines'
import { useMessages } from '../../composables/use-i18n'
import DiffTable from './DiffTable.vue'
import LoadingNotice from './LoadingNotice.vue'

const props = defineProps<{
  /** Der Pfad, als Name des Bereichs zum Rollen. */
  label: string
  /** Die gelesenen Zeilen; ohne sie und ohne `failure` wird noch gelesen. */
  view: DiffView | undefined
  truncated: boolean
  /** Warum es keinen Diff gibt, als Wort. */
  failure: string | undefined
  /** Was statt der Zeilen oder unter ihnen steht, in den Worten des Feldes. */
  words: { binary: string; empty: string; truncated: string }
  /** Lange Zeilen brechen um (DiffTable.vue). */
  wrap?: boolean
  /** Gleiche Läufe falten, leere Nummernspalte weglassen, erste Änderung zeigen; ohne bleibt alles, wie es war. */
  fold?: boolean
}>()

const t = useMessages()
const placeholder = computed(() => {
  if (props.failure !== undefined) return props.failure
  if (props.view?.binary) return props.words.binary
  if (props.view?.hunks.length === 0) return props.words.empty
  return undefined
})
const folded = computed(() => (props.fold && props.view ? foldDiff(props.view) : undefined))
const sides = computed(() => (folded.value ? numberedSides(folded.value) : undefined))

const box = useTemplateRef('box')
/** Steht die erste Änderung unter dem Rand des Feldes, rollt das Feld sie nach oben; nur das Feld, nicht der Dialog. */
async function revealFirstChange() {
  await nextTick()
  const row = box.value?.querySelector<HTMLElement>('tr.added, tr.removed')
  if (!box.value || !row) return
  const top = row.getBoundingClientRect().top - box.value.getBoundingClientRect().top
  if (top + row.offsetHeight > box.value.clientHeight) box.value.scrollTop += top - 8
}
watch(folded, (next) => next && void revealFirstChange(), { immediate: true })
</script>

<template>
  <div ref="box" class="diff" tabindex="0" :aria-label="label">
    <p v-if="placeholder" class="placeholder">{{ placeholder }}</p>
    <LoadingNotice v-else-if="!view" class="placeholder" :label="t.gitBar.loading" />
    <DiffTable v-else-if="folded" :view="folded.view" :gaps="folded.gaps" :sides="sides" :wrap="wrap" />
    <DiffTable v-else :view="view" :wrap="wrap" />
    <p v-if="truncated" class="placeholder">{{ words.truncated }}</p>
  </div>
</template>

<style scoped>
.diff {
  flex: 1;
  min-height: 0;
  padding: 8px 0 24px;
  overflow: auto;
  font: var(--text-s) / 1.6 var(--mono);
}

.diff:focus-visible {
  outline-offset: -2px;
}

.placeholder {
  margin: 0;
  padding: 24px;
  color: var(--muted);
  font-family: var(--sans);
}
</style>

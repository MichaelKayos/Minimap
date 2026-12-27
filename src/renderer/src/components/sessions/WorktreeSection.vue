<script setup lang="ts">
/**
 * Ein Abschnitt der Ansicht eines Worktrees oder des Hauptordners zum Zuklappen
 * (worktree-management/29, Q48, Q51): Überschrift als Knopf mit Pfeil, Titel und
 * Zahl, darunter der Inhalt. Der Stand ist je Abschnitt gemerkt (`worktreeSections`),
 * ab Werk offen, „n beendet“ zu. Leer (`count` 0) steht er zu; Aufklappen gilt dann
 * nur hier. Zugeklappt ist der Inhalt nur verborgen und behält seinen Stand.
 */
import { computed, ref, useId } from 'vue'
import type { WorktreeSectionId } from '../../../../shared/settings'
import { useSettingsStore } from '../../stores/settings'
import AppIcon from '../ui/AppIcon.vue'
import './worktree-details.css'

const props = defineProps<{
  section: WorktreeSectionId
  heading: string
  /** Wie viele Einträge es gibt; ohne Angabe steht keine Zahl da, und der Abschnitt gilt nicht als leer. */
  count?: number | undefined
}>()
defineSlots<{
  default(): unknown
  /** Statt der Zahl ein anderes Wort, etwa „n von m“; ob der Abschnitt leer ist, sagt weiter `count`. */
  count?(): unknown
}>()

const settings = useSettingsStore()
const titleId = useId()
const bodyId = useId()
/** Leer und doch aufgeklappt: nicht gemerkt. */
const emptyOpen = ref(false)
const open = computed(() =>
  props.count === 0 ? emptyOpen.value : (settings.values.worktreeSections[props.section] ?? props.section !== 'ended')
)

function toggle(): void {
  if (props.count === 0) emptyOpen.value = !emptyOpen.value
  else settings.set('worktreeSections', { ...settings.values.worktreeSections, [props.section]: !open.value })
}
</script>

<template>
  <section :aria-labelledby="titleId">
    <h2 :id="titleId">
      <button type="button" class="section-toggle" :aria-expanded="open" :aria-controls="bodyId" @click="toggle">
        <AppIcon name="right" class="worktree-chev" />
        <span>{{ heading }}</span>
        <span v-if="count !== undefined" class="count"><slot name="count">{{ count }}</slot></span>
      </button>
    </h2>
    <div v-show="open" :id="bodyId" class="section-body">
      <slot></slot>
    </div>
  </section>
</template>

<style scoped>
h2 {
  margin: 0 0 4px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.section-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: -6px;
  padding: 2px 8px 2px 4px;
  color: inherit;
  background: transparent;
  border: 0;
  border-radius: var(--radius-m);
  font: inherit;
  cursor: pointer;
}

.section-toggle:hover {
  color: var(--text);
  background: var(--hover);
}

.worktree-chev {
  width: 14px;
  height: 14px;
  color: var(--muted);
}

.section-toggle:hover .worktree-chev {
  color: var(--text);
}

.count {
  margin-inline-start: 2px;
  color: var(--hidden);
  font-weight: 400;
}
</style>

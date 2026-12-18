<script setup lang="ts" generic="T">
/**
 * Eine Liste in der Ansicht eines Worktrees (worktree-management/16) als Abschnitt
 * zum Zuklappen (WorktreeSection.vue) mit Zahl: die Einträge oder ein kurzes Wort, wenn sie leer oder nicht lesbar ist,
 * und „und n weitere“ für den Rest einer langen Liste (WorktreeCappedList.vue). Die Zeilen gibt der
 * Aufrufer im Slot `item`; die Dateilisten dazu ihr Suchfeld (`filter`) und „n von m“ (`count`, 30).
 */
import { computed } from 'vue'
import type { WorktreeSectionId } from '../../../../shared/settings'
import { useMessages } from '../../composables/use-i18n'
import WorktreeCappedList from './WorktreeCappedList.vue'
import WorktreeSection from './WorktreeSection.vue'

defineProps<{
  section: WorktreeSectionId
  heading: string
  /** `undefined`: Git sagte dazu nichts Lesbares. */
  items: readonly T[] | undefined
  /** Wie viele es von `items` insgesamt sind, auch über der Grenze des Hauptprozesses. */
  total: number
  /** Wie viele Einträge der Abschnitt hat, wenn `items` nur die gefilterten sind. */
  unfiltered?: number
  empty: string
  /** Woran eine Zeile hängt, wenn neue dazukommen; ohne Angabe an ihrem Platz. */
  keyOf?: ((item: T) => string) | undefined
}>()
defineSlots<{ item(props: { item: T }): unknown; filter?(): unknown; count?(): unknown }>()
/** So viele Einträge zeigt die Liste; „und n weitere“ erhöht sie. */
const limit = defineModel<number>('limit', { required: true })

const t = useMessages()
const words = computed(() => t.value.environment.worktree.details)
</script>

<template>
  <WorktreeSection :section="section" :heading="heading" :count="items && (unfiltered ?? total)">
    <template v-if="$slots['count']" #count><slot name="count"></slot></template>
    <slot name="filter"></slot>
    <p v-if="!items" class="empty">{{ words.unreadable }}</p>
    <p v-else-if="!items.length" class="empty">{{ empty }}</p>
    <WorktreeCappedList v-else v-model:limit="limit" :items="items" :total="total" :key-of="keyOf">
      <template #item="{ item }"><slot name="item" :item="item" /></template>
    </WorktreeCappedList>
  </WorktreeSection>
</template>

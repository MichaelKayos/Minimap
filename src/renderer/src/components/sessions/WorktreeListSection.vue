<script setup lang="ts" generic="T">
/**
 * Ein Abschnitt der Ansicht eines Worktrees (worktree-management/16): Überschrift
 * mit Zahl, die Liste oder ein kurzes Wort, wenn sie leer oder nicht lesbar ist,
 * und „und n weitere“ für den Rest einer langen Liste. Die Zeilen gibt der
 * Aufrufer im Slot `item`.
 */
import { computed, ref, useId } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { cappedList } from '../../sessions/worktree-details'

const props = defineProps<{
  heading: string
  /** `undefined`: Git sagte dazu nichts Lesbares. */
  items: readonly T[] | undefined
  /** Wie viele es insgesamt sind, auch über der Grenze des Hauptprozesses. */
  total: number
  /** So viele zeigt die Liste zuerst. */
  cap: number
  empty: string
}>()
defineSlots<{ item(props: { item: T }): unknown }>()

const t = useMessages()
const words = computed(() => t.value.environment.worktree.details)
const titleId = useId()
const expanded = ref(false)
const part = computed(() =>
  cappedList(props.items ?? [], { total: props.total, cap: props.cap, expanded: expanded.value })
)
</script>

<template>
  <section :aria-labelledby="titleId">
    <h2 :id="titleId">{{ heading }}<span v-if="items" class="count">{{ total }}</span></h2>
    <p v-if="!items" class="empty">{{ words.unreadable }}</p>
    <p v-else-if="!items.length" class="empty">{{ empty }}</p>
    <ul v-else>
      <li v-for="(item, index) in part.shown" :key="index"><slot name="item" :item="item" /></li>
    </ul>
    <button v-if="part.more" type="button" class="more" @click="expanded = true">{{ words.more(part.more) }}</button>
    <p v-else-if="part.beyond" class="more">{{ words.more(part.beyond) }}</p>
  </section>
</template>

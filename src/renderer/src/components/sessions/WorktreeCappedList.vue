<script setup lang="ts" generic="T">
/**
 * Eine lange Liste in der Ansicht eines Worktrees: zuerst `limit` Einträge, dann
 * „und n weitere“ für den Rest (worktree-management/16), je Klick höchstens `MORE_ROWS`. Für die Abschnitte und
 * die Dateien eines Commits (34); die Zeile gibt der Aufrufer im Slot `item`.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { cappedList, MORE_ROWS } from '../../sessions/worktree-details'

const props = defineProps<{
  items: readonly T[]
  /** Wie viele es insgesamt sind, auch über der Grenze des Hauptprozesses. */
  total: number
  /** Woran eine Zeile hängt, wenn neue dazukommen; ohne Angabe an ihrem Platz. */
  keyOf?: ((item: T) => string) | undefined
}>()
defineSlots<{ item(props: { item: T }): unknown }>()
/** So viele Einträge zeigt die Liste; „und n weitere“ erhöht sie. */
const limit = defineModel<number>('limit', { required: true })

const t = useMessages()
const words = computed(() => t.value.environment.worktree.details)
const part = computed(() => cappedList(props.items, { total: props.total, limit: limit.value }))
</script>

<template>
  <ul>
    <li v-for="(item, index) in part.shown" :key="keyOf?.(item) ?? index"><slot name="item" :item="item" /></li>
  </ul>
  <button v-if="part.more" type="button" class="more" @click="limit += MORE_ROWS">{{ words.more(part.more) }}</button>
  <p v-else-if="part.beyond" class="more">{{ words.more(part.beyond) }}</p>
</template>

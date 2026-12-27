<script setup lang="ts">
/**
 * Die Markierungen einer Frage (agent-driven-interactions/18, bedienung.md „Prüfen und überarbeiten“): je Eintrag Ort,
 * Fassung, Kommentar und Statuswort, die neuesten zuerst. Verwaiste stehen in einer eigenen Gruppe und bleiben dort
 * auffindbar; der Rahmen verschiebt sie nicht. „Rückfrage“ meldet die Fundstelle an den Aufrufer (Leiste oder Composer).
 */
import { computed } from 'vue'
import type { Annotation } from '../../../../shared/interactions/annotations'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import { anchorLabel, markerGroups, markTargetsOf } from '../../interactions/feedback-view'

/** `askRefusal`: warum die Rückfrage gerade nicht geht; das Wort dazu zeigt der Aufrufer einmal (Karte im Chat). */
const props = defineProps<{ item: FrameItem; askRefusal?: string | undefined }>()
const emit = defineEmits<{ ask: [place: string] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.feedback)
const groups = computed(() => markerGroups(props.item))
const targets = computed(() => markTargetsOf(props.item))
const label = (one: Annotation) => anchorLabel(one.anchor, targets.value, words.value)
/** Erst die Markierungen an ihrem Ziel, dann die verwaisten mit ihrer Zahl; eine leere Gruppe entfällt. */
const lists = computed(() => {
  const { placed, orphaned } = groups.value
  return [
    { key: 'placed', title: words.value.markers, word: words.value.sent, items: placed, test: undefined },
    {
      key: 'orphaned',
      title: words.value.orphaned(orphaned.length),
      word: words.value.orphanedWord,
      items: orphaned,
      test: 'orphaned'
    }
  ].filter((group) => group.items.length > 0)
})
/** Die Fundstelle, wie die Rückfrage sie nennt: Fassung und Ort. */
const placeOf = (one: Annotation) => `${words.value.version(one.version)} · ${label(one)}`
</script>

<template>
  <div v-if="item.annotations?.length" class="markers">
    <template v-for="group in lists" :key="group.key">
      <component :is="group.key === 'placed' ? 'h3' : 'h4'" class="markers-title" :data-test="group.test">
        {{ group.title }}
      </component>
      <ul class="marker-list" :data-test="group.key === 'placed' ? 'markers' : undefined">
        <li
          v-for="one in group.items"
          :key="one.eventId"
          class="marker"
          :class="{ orphaned: group.key === 'orphaned' }"
          :data-event="one.eventId"
        >
          <span class="where" dir="auto">{{ label(one) }}</span>
          <span class="meta">{{ words.version(one.version) }} · {{ group.word }}</span>
          <span class="comment" dir="auto">{{ one.comment }}</span>
          <button
            type="button"
            class="button quiet small"
            :disabled="askRefusal !== undefined"
            @click="emit('ask', placeOf(one))"
          >
            {{ words.ask }}
          </button>
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.markers {
  display: grid;
  gap: 6px;
  min-width: 0;
  /* Viele Markierungen drücken den Rahmen nicht weg: die Liste rollt selbst. */
  max-height: 14rem;
  overflow-y: auto;
}

.markers-title {
  margin: 0;
  font-size: var(--text-s);
  color: var(--muted);
}

.marker-list {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.marker {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  overflow-wrap: anywhere;
}

.where {
  font-weight: 600;
}

.meta {
  color: var(--muted);
  font-size: var(--text-s);
}

.comment {
  flex: 1 1 16ch;
  min-width: 0;
}
</style>

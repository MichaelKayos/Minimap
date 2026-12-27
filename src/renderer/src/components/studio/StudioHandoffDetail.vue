<script setup lang="ts">
/**
 * Das Auftragsdetail unter der Zeile zum letzten Auftrag (design-studio/18, 24):
 * wie das Ergebnis zurückkommt, abgelehnte Ergebnisse und je Rückmeldung die
 * gesendete Revision aus der eingefrorenen Kopie mit einem Link zur aktuellen.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useStudioHandoffsStore } from '../../stores/studio-handoffs'
import { useStudioNotesStore } from '../../stores/studio-notes'

defineProps<{ way: string | undefined }>()
const store = useStudioHandoffsStore()
const notes = useStudioNotesStore()
const t = useMessages()

const words = computed(() => t.value.studio.handoff)
const refusals = computed(() =>
  (store.strip?.refusals ?? []).map((reason) => words.value.refused(words.value.refusals[reason]))
)
</script>

<template>
  <div class="detail" data-handoff-detail>
    <span v-if="way" class="word" data-handoff-way>{{ way }}</span>
    <ul v-if="refusals.length" class="refusals" data-handoff-refusals>
      <li v-for="(refusal, index) in refusals" :key="index">{{ refusal }}</li>
    </ul>
    <span v-if="store.stripItems?.missing" class="word">{{ words.missingFile }}</span>
    <div v-for="item in store.stripItems?.items ?? []" :key="item.note" class="item" data-handoff-item>
      <span class="line">
        <span class="mono">{{ item.no }}</span>
        <span>{{ words.sentRevision(item.revision) }}</span>
        <button
          v-if="item.current !== undefined"
          type="button"
          class="text-button action"
          data-handoff-current
          @click="notes.edit(item.note)"
        >
          {{ words.current(item.current) }}
        </button>
      </span>
      <p class="frozen">{{ item.comment }}</p>
    </div>
  </div>
</template>

<style scoped>
.mono {
  color: var(--muted);
  font-family: var(--mono);
}

.word {
  color: var(--muted);
}

.detail {
  display: grid;
  flex-basis: 100%;
  gap: 6px;
}

.item {
  display: grid;
  gap: 2px;
}

.line {
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
  color: var(--muted);
}

.frozen {
  margin: 0;
  color: var(--text);
  font-size: var(--text-m);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.action {
  color: var(--accent);
}

.refusals {
  margin: 0;
  padding: 0;
  color: var(--muted);
  list-style: none;
}
</style>

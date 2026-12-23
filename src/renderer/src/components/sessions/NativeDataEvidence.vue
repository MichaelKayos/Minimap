<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import {
  assignment,
  assignmentWord,
  dataCellText,
  evidenceQuote,
  type DataBlock,
  type DataRow
} from '../../sessions/native-data-view'

/** Der Beleg der gewählten Zeile: Zuordnung als Wort, Quelle, Revision, Stelle, Auszug und Übernahme als Bezug. */
const props = defineProps<{ block: DataBlock; row: DataRow }>()
const emit = defineEmits<{ quote: [text: string] }>()

const messages = useMessages()
const t = computed(() => messages.value.nativeChat.blocks.data)
const result = computed(() => assignment(props.block, props.row))
const name = computed(() => dataCellText(props.row.cells[0] ?? null, currentLocale()) ?? t.value.missing)
const view = useTemplateRef<HTMLElement>('view')

defineExpose({ focus: () => view.value?.focus() })
</script>
<template>
  <section ref="view" class="evidence" tabindex="-1" :aria-label="t.evidence">
    <strong>{{ name }}</strong>
    <p :class="{ unchecked: result.state === 'unchecked' }">{{ assignmentWord(result, t) }}</p>
    <p v-if="'source' in result || row.evidence" class="meta">
      <span v-if="'source' in result">{{ t.source }}: {{ result.source.label }}</span>
      <span v-if="row.evidence?.revision">{{ t.revision }} {{ row.evidence.revision }}</span>
      <span v-if="row.evidence?.location">{{ row.evidence.location }}</span>
    </p>
    <blockquote v-if="row.evidence?.excerpt" dir="auto">{{ t.excerpt(row.evidence.excerpt) }}</blockquote>
    <div>
      <!-- Der Datenknoten im Compose-Baum (Ticket 37) setzt eigene Aktionen statt der Übernahme in den Composer. -->
      <slot>
        <button
          class="button quiet small"
          type="button"
          @click="emit('quote', evidenceQuote(block, row, t, currentLocale()))"
        >
          {{ t.reference }}
        </button>
      </slot>
    </div>
  </section>
</template>
<style scoped>
.evidence {
  display: grid;
  gap: 4px;
  padding: 8px 10px;
  border-inline-start: 2px solid var(--line);
}
p,
blockquote {
  margin: 0;
}
.unchecked {
  color: var(--amber);
}
.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0 10px;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>

<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { groupSummary, type ActionGroup } from '../../sessions/native-timeline'
import type { ReviewTarget } from '../../sessions/native-review-targets'
import NativeActivity from './NativeActivity.vue'

const props = defineProps<{
  items: ActionGroup['items']
  /** Abfragen im Projekt oder Dateiänderungen (native-agent-sessions/48). */
  kind?: ActionGroup['kind']
  copied: string | undefined
  targets?: readonly ReviewTarget[] | undefined
}>()
defineEmits<{ copy: [id: string, text: string]; review: [sequence: number, trigger: HTMLElement, line?: number] }>()
const messages = useMessages()
const summary = computed(() => groupSummary(props.items))
// Ein Fehler nennt Stand und Datei schon in der eingeklappten Zeile.
const label = computed(() => {
  const t = messages.value.nativeExecution
  const { total, done, state, issues } = summary.value
  const count = props.kind === 'changes' ? t.changes(total) : t.exploration(total)
  const work = done < total ? t.progress(done, total) : undefined
  return [count, work, messages.value.nativeChat.activity[state], ...issues].filter(Boolean).join(' · ')
})
</script>
<template>
  <details v-if="items.length > 1" class="exploration">
    <summary data-find-text :class="{ failed: summary.issues.length > 0 }">{{ label }}</summary>
    <div class="steps">
      <NativeActivity
        v-for="row in items"
        :key="row.id"
        :event="row.event"
        :copied="copied === row.id"
        :targets="targets"
        @copy="$emit('copy', row.id, $event)"
        @review="(sequence, trigger, line) => $emit('review', sequence, trigger, line)"
      />
    </div>
  </details>
  <NativeActivity
    v-else-if="items[0]"
    :event="items[0].event"
    :copied="copied === items[0].id"
    :targets="targets"
    @copy="$emit('copy', items[0]!.id, $event)"
    @review="(sequence, trigger, line) => $emit('review', sequence, trigger, line)"
  />
</template>
<style scoped>
.exploration {
  min-width: 0;
  color: var(--muted);
  font-size: var(--text-m);
}
summary {
  cursor: pointer;
  line-height: 1.6;
}
summary:hover {
  color: var(--text);
}
summary.failed {
  color: var(--red);
}
.steps {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
  padding-left: 12px;
  margin: 6px 0 0 4px;
  border-left: 1px solid var(--line);
}
</style>

<script setup lang="ts">
/** Eine Unterhaltung als Zeile: worum es geht, die letzte Nachricht, was sie will, mit wem und wie lange sie ruht. */
import { computed, useTemplateRef } from 'vue'
import type { RemoteInboxRow } from '../../../../../shared/remote/inbox'
import { useRemoteText } from '../../composables/use-remote-text'
import { useRowFocus } from '../../composables/use-view-focus'
import { needsYou } from '../../inbox/inbox-list'
import AgeWord from '../ui/AgeWord.vue'

const props = defineProps<{
  row: RemoteInboxRow
  selected: boolean
  /** Es stehen Unterhaltungen mehrerer Projekte da. */
  named: boolean
}>()
defineEmits<{ open: [] }>()
const t = useRemoteText()
useRowFocus(useTemplateRef('button'), () => props.row.id)
const state = computed(() => {
  const { asks, running } = props.row
  if (asks && needsYou(props.row)) return { word: t.value.inbox.asks[asks], look: 'status-needs-you' }
  return running ? { word: t.value.inbox.running, look: 'status-running' } : undefined
})
</script>

<template>
  <button ref="button" type="button" class="row-button" :aria-current="selected || undefined" @click="$emit('open')">
    <span class="row-title">{{ row.title }}</span>
    <span v-if="row.excerpt && row.excerpt !== row.title" class="excerpt">{{ row.excerpt }}</span>
    <span class="row-meta">
      <span v-if="state" class="status-label" :class="state.look"
        ><span class="status-dot" /><span class="status-word">{{ state.word }}</span></span
      >
      <span v-if="row.agents.length">{{ row.agents.join(', ') }}</span>
      <span v-if="named">{{ row.project }}</span>
      <AgeWord class="age" :ms="row.quietMs" />
    </span>
  </button>
</template>

<style scoped>
.excerpt {
  display: block;
  margin-top: 2px;
  overflow: hidden;
  color: var(--muted);
  font-size: var(--text-m);
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

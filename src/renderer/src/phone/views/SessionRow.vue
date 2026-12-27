<script setup lang="ts">
/** Eine Session als Zeile, überall gleich: Titel, worauf sie wartet, Projekt, Ort und wie lange sie ruht. */
import { computed, useTemplateRef } from 'vue'
import { Lock } from '@lucide/vue'
import type { RemoteRow } from '../../../../shared/remote'
import NativeProviderMark from '../../components/sessions/NativeProviderMark.vue'
import { sessionStatusWord, statusClass, waitingWord } from '../../sessions/status'
import { useRemoteText } from '../composables/use-remote-text'
import { useRowFocus } from '../composables/use-view-focus'
import { isReadOnly } from '../session-groups'
import AgeWord from './AgeWord.vue'

const props = defineProps<{
  row: RemoteRow
  selected?: boolean
  /** Nennt den Status selbst, wo ihn keine Überschrift nennt. */
  stated?: boolean
}>()
defineEmits<{ open: [] }>()
const t = useRemoteText()
useRowFocus(useTemplateRef('button'), () => props.row.id)
const locked = computed(() => isReadOnly(props.row))
const waiting = computed(() => {
  const word = waitingWord(props.row)
  return word && word.charAt(0).toUpperCase() + word.slice(1)
})
</script>

<template>
  <button ref="button" type="button" class="row-button" :aria-current="selected || undefined" @click="$emit('open')">
    <span class="row-title">{{ row.title }}</span>
    <span v-if="waiting" class="waiting">{{ waiting }}</span>
    <span class="row-meta">
      <span v-if="stated" class="status-label" :class="statusClass(row.status)"
        ><span class="status-dot" /><span class="status-word">{{ sessionStatusWord(row.status) }}</span></span
      >
      <span class="word"><NativeProviderMark :provider="row.provider" />{{ row.project }}</span>
      <span v-if="row.place || locked" class="word"
        ><Lock v-if="locked" :size="13" role="img" :aria-label="t.readOnly" />{{
          row.place && t.place[row.place]
        }}</span
      >
      <AgeWord v-if="row.quietMs !== undefined" class="age" :ms="row.quietMs" />
    </span>
  </button>
</template>

<style scoped>
.waiting {
  display: block;
  margin-top: 2px;
  font-size: var(--text-m);
}
</style>

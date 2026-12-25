<script setup lang="ts">
/** Eine Zeile der Leseansicht: eine Nachricht als HTML, sobald es gerendert ist, sonst als Klartext; oder Werkzeuge. */
import { computed } from 'vue'
import type { ReadingRow } from '../../sessions/reading'
import MarkdownView from '../preview/MarkdownView.vue'
import ReadingLine from './ReadingLine.vue'

const props = defineProps<{
  row: ReadingRow
  assistant?: string
  /** Das HTML je Text einer Nachricht; fehlt es, steht sie als Klartext da. */
  rendered: ReadonlyMap<string, string | null>
}>()
const html = computed(() => (props.row.kind === 'message' ? props.rendered.get(props.row.entry.text) : undefined))
</script>

<template>
  <ReadingLine :row="row" :assistant="assistant">
    <template v-if="html" #default>
      <MarkdownView class="message-body" :html="html" :context="{ profile: 'chat' }" />
    </template>
  </ReadingLine>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { bindBlockAction } from '../../../../shared/sessions/native-blocks'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { useMessages } from '../../composables/use-i18n'
import type { BlockRow } from '../../sessions/native-block-timeline'
import { blockText } from '../../sessions/native-block-view'
import NativeBlockCode from './NativeBlockCode.vue'
import NativeBlockData from './NativeBlockData.vue'
import NativeBlockDiagram from './NativeBlockDiagram.vue'
import NativeBlockInteraction from './NativeBlockInteraction.vue'
import NativeBlockMarkdown from './NativeBlockMarkdown.vue'
import NativeBlockMath from './NativeBlockMath.vue'
import NativeBlockMedia from './NativeBlockMedia.vue'
import NativeBlockUnsupported from './NativeBlockUnsupported.vue'
import type { ReviewTarget } from '../../sessions/native-review-targets'

const props = defineProps<{
  row: BlockRow
  html: string | null | undefined
  copyLabel: string
  /** Der Stand der Session; fehlt beim Beobachten. */
  live: NativeSnapshot | undefined
  /** Die geänderten Dateien dieser Session, in deren Review ein Code-Block springen kann. */
  targets?: readonly ReviewTarget[] | undefined
}>()
const emit = defineEmits<{
  copy: [text: string]
  quote: [text: string]
  review: [sequence: number, trigger: HTMLElement, line?: number]
}>()

const messages = useMessages()
const t = computed(() => messages.value.nativeChat.blocks)
const block = computed(() => props.row.block)
// Nur der Block des laufenden Auftrags ist an Aktionen gebunden; ein historischer nie.
const bound = computed(() => !('reason' in bindBlockAction(props.row, props.live, block.value.version)))
</script>
<template>
  <section
    class="native-block"
    :class="[block.author, block.type]"
    :aria-label="t.kind[block.type]"
    :data-block="block.blockId"
    :data-bound="bound || undefined"
  >
    <p v-if="block.status !== 'complete'" class="status">{{ t.status[block.status] }}</p>
    <p v-if="block.type === 'unsupported'" class="status">{{ t.kind.unsupported }}</p>
    <!-- Je Blocktyp eine Zeile. Ein neuer Typ ohne Zeile landet beim Rückfall und scheitert an dessen Typ. -->
    <NativeBlockMarkdown v-if="row.block.type === 'markdown'" :block="row.block" :html="html" />
    <NativeBlockCode
      v-else-if="row.block.type === 'code'"
      :block="row.block"
      :html="html"
      :targets="targets"
      @review="(sequence, trigger, line) => emit('review', sequence, trigger, line)"
    />
    <NativeBlockMath v-else-if="row.block.type === 'math'" :block="row.block" :html="html" />
    <NativeBlockDiagram v-else-if="row.block.type === 'diagram'" :block="row.block" :html="html" />
    <NativeBlockInteraction v-else-if="row.block.type === 'interaction'" :block="row.block" />
    <NativeBlockData v-else-if="row.block.type === 'data'" :block="row.block" @quote="emit('quote', $event)" />
    <NativeBlockMedia v-else-if="row.block.type === 'media'" :block="row.block" @quote="emit('quote', $event)" />
    <NativeBlockUnsupported v-else :block="row.block" />
    <div class="tools">
      <button class="button quiet small" type="button" @click="emit('copy', blockText(block))">{{ copyLabel }}</button>
    </div>
  </section>
</template>
<style scoped>
.native-block {
  display: grid;
  gap: 6px;
  min-width: 0;
  max-width: 72ch;
  overflow-wrap: anywhere;
  line-height: 1.65;
  font-size: var(--text-base);
}
.native-block.user {
  align-self: flex-end;
}
.tools {
  display: flex;
  gap: 4px;
}
.user .tools {
  justify-content: flex-end;
}
.status {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>

<script setup lang="ts">
/**
 * Die Vorschau eines Boards, wie es an einem anderen Ort stünde, mit den Bezügen, die dort neutral werden: beim
 * Übertragen in den anderen Speicherbereich (whiteboards/07) und beim Sichern als Vorlage (whiteboard-vorlagen/01).
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { TransferPreview } from '../../composables/use-whiteboard-transfer'
import { boardPreview } from '../../whiteboards/board-preview'
import WhiteboardPreview from './WhiteboardPreview.vue'

const props = defineProps<{ preview: TransferPreview | undefined; checking: boolean; label: string }>()
const t = useMessages()
const words = computed(() => t.value.whiteboardTransfer)

const drawing = computed(() =>
  props.preview ? boardPreview({ kind: 'text', text: props.preview.text, hash: props.preview.hash }) : undefined
)
</script>

<template>
  <section class="preview-box" :aria-label="label" :aria-busy="checking || undefined">
    <WhiteboardPreview :preview="drawing" />
    <p v-if="checking" class="status">{{ words.checking }}</p>
    <template v-else-if="preview && preview.replaced.length > 0">
      <p class="status">{{ words.replaced(preview.replaced.length) }}</p>
      <ul class="replaced">
        <li v-for="item in preview.replaced" :key="item.id">
          {{ words.kinds[item.kind] }}<template v-if="item.label"> · {{ item.label }}</template>
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.preview-box {
  display: grid;
  gap: 6px;
  border: 1px solid var(--line);
  border-radius: 6px;
  padding-bottom: 8px;
  overflow: hidden;
}

.status {
  margin: 0;
  padding: 0 10px;
  color: var(--muted);
  overflow-wrap: anywhere;
}

.replaced {
  margin: 0;
  padding: 0 10px 0 28px;
  max-height: 96px;
  overflow: auto;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>

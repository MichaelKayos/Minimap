<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { useDocumentReviews } from '../../composables/use-document-reviews'
import { useMessages } from '../../composables/use-i18n'
import ModalDialog from '../ui/ModalDialog.vue'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ reviews: ReturnType<typeof useDocumentReviews> }>()
const { unresolved, busy, conflict, assign } = props.reviews
const t = useMessages()
const labels = computed(() => t.value.files.anchors)
const open = ref(false)
watch(unresolved, (items) => {
  if (!items.length) open.value = false
})
</script>
<template>
  <button
    v-if="unresolved.length"
    class="button quiet review-anchors small"
    type="button"
    aria-haspopup="dialog"
    @click="open = true"
  >
    {{ labels.count(unresolved.length) }}
  </button>
  <ModalDialog
    v-if="open"
    class="modal-dialog anchor-dialog"
    :aria-label="labels.title"
    return-focus
    @close="open = false"
  >
    <header>
      <h2>{{ labels.title }}</h2>
      <button
        class="button quiet square"
        type="button"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="open = false"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <p v-if="conflict" role="alert">{{ labels.conflict }}</p>
    <section v-for="item in unresolved" :key="item.note.id">
      <strong>{{ labels[item.kind] }}</strong>
      <p>{{ item.note.body }}</p>
      <blockquote>{{ item.note.anchor?.quote }}</blockquote>
      <p v-if="item.candidates.length">{{ labels.prompt }}</p>
      <button
        v-for="target in item.candidates"
        :key="target.start"
        type="button"
        class="button assign-review"
        :disabled="busy"
        @click="assign(item.note.id, item.version, target)"
      >
        <span>{{ labels.choose(target.startLine, target.endLine) }}</span>
        <span>{{ target.quote }}</span>
      </button>
    </section>
  </ModalDialog>
</template>
<style scoped>
.anchor-dialog {
  width: min(640px, calc(100vw - 32px));
  max-height: 80vh;
  overflow: auto;
  white-space: normal;
  padding: 16px;
  overflow-wrap: anywhere;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
h2 {
  font-size: var(--text-l);
  margin: 0;
}
section {
  padding-block: 12px;
  border-top: 1px solid var(--line);
  margin-top: 8px;
}
blockquote {
  margin: 8px 0;
  padding-inline-start: 10px;
  border-inline-start: 3px solid var(--line-strong);
  white-space: pre-wrap;
}
.assign-review {
  display: grid;
  justify-content: start;
  width: 100%;
  margin-top: 6px;
  white-space: pre-wrap;
  text-align: left;
}
.assign-review span:first-child {
  color: var(--accent);
}
.assign-review span:last-child {
  max-height: 9em;
  overflow: auto;
}
</style>

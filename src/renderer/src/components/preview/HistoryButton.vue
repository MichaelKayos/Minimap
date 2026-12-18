<script setup lang="ts">
import { defineAsyncComponent, provide, shallowRef, ref } from 'vue'
import { reviewUndo } from '../../composables/use-review-undo'
import type { ComparisonDocument } from '../../composables/use-comparison-base'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'

defineProps<ComparisonDocument>()
const emit = defineEmits<{ restore: [text: string] }>()
const dialog = ref<'history' | 'comparison'>()
const DocumentComparison = defineAsyncComponent(() => import('./DocumentComparison.vue'))
const t = useMessages()
// Bleibt beim Wechsel der Vergleichsbasis und beim erneuten Öffnen derselben Datei in diesem Feld bestehen.
provide(reviewUndo, shallowRef())
const DocumentHistory = defineAsyncComponent(() => import('./DocumentHistory.vue'))
</script>

<template>
  <button
    type="button"
    class="button quiet square document-history"
    :title="t.files.history.title"
    :aria-label="t.files.history.title"
    aria-haspopup="dialog"
    @click="dialog = 'history'"
  >
    <AppIcon name="history" />
  </button>
  <Teleport v-if="dialog" to="body">
    <DocumentHistory
      v-if="dialog === 'history'"
      :path="path"
      :text="text"
      @compare="dialog = 'comparison'"
      @close="dialog = undefined"
      @restore="emit('restore', $event)"
    />
    <DocumentComparison
      v-else
      :path="path"
      :text="text"
      :opening="opening"
      :disk-hash="diskHash"
      @replace="emit('restore', $event)"
      @close="dialog = undefined"
    />
  </Teleport>
</template>

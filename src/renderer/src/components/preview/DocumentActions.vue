<script setup lang="ts">
import type { ComparisonBase } from '../../composables/use-comparison-base'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import ReaderButton from './ReaderButton.vue'
import HistoryButton from './HistoryButton.vue'
defineProps<{
  opening: ComparisonBase | undefined
  diskHash: string | null
  asMarkdown: boolean
  modeSwitch: boolean
  deferred: boolean
  editable: boolean
  path: string
  text: string | undefined
  navigation: { available: boolean; expanded: boolean; toggle: () => void } | null
}>()
const emit = defineEmits<{ restore: [text: string] }>()
const t = useMessages()
</script>
<template>
  <ReaderButton v-if="asMarkdown && (modeSwitch || deferred)" />
  <HistoryButton
    :opening="opening"
    :disk-hash="diskHash"
    v-if="editable && text !== undefined"
    :text="text"
    :path="path"
    @restore="emit('restore', $event)"
  />
  <button
    v-if="navigation?.available"
    type="button"
    class="button quiet square outline-toggle"
    :aria-label="t.files.outline.title"
    :title="t.files.outline.title"
    :aria-expanded="navigation.expanded"
    @click="navigation?.toggle()"
  >
    <AppIcon name="list" />
  </button>
</template>

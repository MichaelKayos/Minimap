<script setup lang="ts">
import type { NativeBlock } from '../../../../shared/sessions/native-blocks'
import MarkdownView from '../preview/MarkdownView.vue'

defineProps<{ block: Extract<NativeBlock, { type: 'markdown' }>; html: string | null | undefined }>()
</script>
<template>
  <MarkdownView v-if="html" data-find-text class="answer" dir="auto" :html="html" :context="{ profile: 'chat' }" />
  <p v-else data-find-text dir="auto">{{ block.text }}</p>
</template>
<style scoped>
p {
  white-space: pre-wrap;
  margin: 0;
}
</style>

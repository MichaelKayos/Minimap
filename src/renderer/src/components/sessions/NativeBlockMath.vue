<script setup lang="ts">
import type { NativeBlock } from '../../../../shared/sessions/native-blocks'
import NativeBlockFigure from './NativeBlockFigure.vue'

defineProps<{ block: Extract<NativeBlock, { type: 'math' }>; html: string | null | undefined }>()
</script>
<template>
  <NativeBlockFigure :alt="block.alt" :source="block.tex" :html="html" />
</template>

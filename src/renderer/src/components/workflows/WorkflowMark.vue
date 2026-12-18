<script setup lang="ts">
import type { ElementKind } from '../../workflows/diagram'
defineProps<{ kind: ElementKind }>()
const paths = {
  start: 'M10 2a8 8 0 1 1 0 16a8 8 0 1 1 0-16Z',
  end: 'M10 2a8 8 0 1 1 0 16a8 8 0 1 1 0-16ZM10 4a6 6 0 1 1 0 12a6 6 0 1 1 0-12Z',
  human: 'M10 2a3.5 3.5 0 1 1 0 7a3.5 3.5 0 1 1 0-7ZM3 18c0-9 14-9 14 0Z',
  agent: 'M10 2v3M4 5h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 9v2m6-2v2m-5 3h4',
  prompt: 'M2 3h16v11H8l-5 4v-4H2ZM6 7l2 2-2 2m4 0h4',
  service: 'M7 5l-5 5 5 5m6-10 5 5-5 5m-2-12L9 17',
  exclusive: 'M4 4l12 12M4 16L16 4',
  parallel: 'M2 10h16M10 2v16',
  subprocess: 'M3 3h14v14H3ZM6 10h8m-4-4v8',
  call: 'M9 4H3v13h13v-6M8 12l9-9m-6 0h6v6',
  lane: 'M2 3h16v14H2ZM6 3v14M2 10h16'
}
</script>
<template>
  <svg
    class="symbol"
    width="1em"
    height="1em"
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    stroke-width="1.6"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="paths[kind]" />
  </svg>
</template>
<style scoped>
.symbol {
  flex-shrink: 0;
}
</style>

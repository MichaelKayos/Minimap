<script setup lang="ts">
import { computed } from 'vue'
import { fileIcon, folderIcon } from '../../explorer/file-icon'

const props = defineProps<{ name: string; folder?: boolean; expanded?: boolean }>()
const icon = computed(() => (props.folder ? folderIcon(!!props.expanded) : fileIcon(props.name)))
</script>

<template>
  <svg
    class="file-glyph"
    :style="{ '--file-kind-color': icon.color }"
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    stroke-width="1.45"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="icon.path" />
  </svg>
</template>

<style scoped>
.file-glyph {
  flex: none;
  width: 16px;
  height: 16px;
  color: var(--file-glyph-color, var(--file-kind-color));
}
</style>

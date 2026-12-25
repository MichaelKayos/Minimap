<script setup lang="ts">
/** Name und Pfad eines Ordners im Menü des Umschalters (FolderSwitcher.vue), an einer Sandbox mit ihrem Chip. */
import type { Environment } from '../../../../shared/environment'
import SandboxChip from '../ui/SandboxChip.vue'

defineProps<{ environment: Environment }>()
</script>

<template>
  <span class="text">
    <span class="entry-line">
      <bdi class="entry-name truncate">{{ environment.name }}</bdi>
      <SandboxChip v-if="environment.sandbox" />
    </span>
    <span class="path truncate">{{ environment.path }}</span>
  </span>
</template>

<style scoped>
.entry-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.path {
  color: var(--hidden);
  font-size: var(--text-s);
}
</style>

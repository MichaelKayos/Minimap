<script setup lang="ts">
/** Über dem Text der Vorlage: ihre Datei und was mit dem Ticket geschieht; ohne beides nichts. */
defineProps<{ file: string | undefined; move: string | undefined }>()
</script>

<template>
  <p v-if="file || move" class="preview-info">
    <span v-if="file" class="path">{{ file }}</span>
    <span v-if="file && move"> · </span>
    <span v-if="move">{{ move }}</span>
  </p>
</template>

<style scoped>
.preview-info {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}
</style>

<script setup lang="ts">
/** Beschriftung einer Zeile in „Whiteboard öffnen“: Name, Ordner (wenn nicht am Speicherort) und Art oder Grund. */
defineProps<{ name: string; path: string; folder: string | undefined; kind: string }>()
</script>

<template>
  <span class="name" :title="path">{{ name }}</span>
  <span v-if="folder" class="folder">{{ folder }}</span>
  <span class="kind">{{ kind }}</span>
</template>

<style scoped>
.name,
.folder {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.folder,
.kind {
  color: var(--muted);
  font-size: var(--text-s);
}

.kind {
  flex: none;
  margin-inline-start: auto;
}
</style>

<script setup lang="ts">
/** Was die Einrichtung angelegt hat, ein Pfad je Zeile. */
defineProps<{ paths: string[] }>()
</script>

<template>
  <ul class="paths">
    <li v-for="path in paths" :key="path"><code>{{ path }}</code></li>
  </ul>
</template>

<style scoped>
.paths {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.paths code {
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}
</style>

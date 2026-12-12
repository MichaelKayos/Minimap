<script setup lang="ts">
/** Was die Einrichtung angelegt hat, ein Pfad je Zeile. */
defineProps<{ paths: string[] }>()
</script>

<template>
  <ul class="paths compact-list">
    <li v-for="path in paths" :key="path"><code>{{ path }}</code></li>
  </ul>
</template>

<style scoped>
.paths code {
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}
</style>

<script setup lang="ts">
/** Was die Einrichtung angelegt hat, ein Pfad je Zeile. Aussehen: `.paths` im Dialog. */
defineProps<{ paths: string[] }>()
</script>

<template>
  <ul class="paths">
    <li v-for="path in paths" :key="path"><code>{{ path }}</code></li>
  </ul>
</template>

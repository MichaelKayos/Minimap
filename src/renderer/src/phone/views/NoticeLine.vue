<script setup lang="ts">
/** Eine Meldung über der Ansicht; ohne Text nichts. */
defineProps<{ text: string | undefined }>()
</script>

<template>
  <p v-if="text" class="notice" role="status">{{ text }}</p>
</template>

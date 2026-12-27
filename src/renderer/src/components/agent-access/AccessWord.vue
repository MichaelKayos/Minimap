<script setup lang="ts">
/**
 * Ein Wort der Statusleiste in Teilen (`wordParts` in `access-view.ts`, agenten-zugriff/17): Wird es eng, kürzt sich nur
 * der Name; das Verb bleibt mit seinem Leerzeichen stehen (Live-Prüfung bei 1030 px).
 */
defineProps<{ parts: { before: string; name: string; after: string }; more?: string }>()
</script>

<template>
  <span v-if="parts.before" class="verb">{{ parts.before }}</span
  ><span v-if="parts.name" class="name">{{ parts.name }}</span><span class="verb">{{ parts.after }}</span
  ><span v-if="more" class="more">{{ more }}</span>
</template>

<style scoped>
.name {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.verb {
  flex: none;
  white-space: pre;
}

.more {
  flex: none;
  margin-inline-start: 6px;
}
</style>

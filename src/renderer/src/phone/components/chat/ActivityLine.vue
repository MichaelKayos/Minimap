<script setup lang="ts">
/** Die eine Zeile am Ende des Verlaufs: was gerade geschieht oder geladen wird. Sie bleibt immer gleich hoch. */
defineSlots<{ mark(): unknown; default(): unknown; end?(): unknown }>()
</script>

<template>
  <p class="activity"><slot name="mark" /><slot /><slot name="end" /></p>
</template>

<style scoped>
/* So hoch und dort, wo nach dem Lauf die Knöpfe der Antwort stehen (`.more` in `ChatMessage.vue`, remote-control/218). */
.activity {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  margin: 0 0 -14px;
  color: var(--muted);
  font-size: var(--text-m);
}
</style>

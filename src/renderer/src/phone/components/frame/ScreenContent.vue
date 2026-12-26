<script setup lang="ts">
/** Der rollende Inhalt einer Ansicht, das Einzige, was in ihr rollt. */
defineProps<{
  /** Ein Gespräch oder Formular: Breit bleibt es lesbar schmal, an derselben Kante wie das Eingabefeld. */
  chat?: boolean
}>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <div class="scroll" :class="{ chat }"><slot /></div>
</template>

<style scoped>
.scroll {
  flex: 1;
  min-height: 0;
  padding: 0 16px max(24px, var(--bottom-inset));
  overflow-y: auto;
  overscroll-behavior: contain;
}

.scroll.chat {
  padding-inline: var(--reading-inset, 16px);
}

/* Unter der Titelleiste blendet der Inhalt aus, statt an einer Linie zu enden. */
.scroll::before {
  position: sticky;
  top: 0;
  z-index: 1;
  display: block;
  flex: none;
  height: 12px;
  margin: 0 -16px;
  background: linear-gradient(var(--base), transparent);
  content: '';
  pointer-events: none;
}

/* Die erste Überschrift hat ihren Abstand schon vom Kopf. */
.scroll > :deep(:first-child > h2) {
  margin-top: 4px;
}
</style>

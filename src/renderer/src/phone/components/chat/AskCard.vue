<script setup lang="ts">
/** Der Rahmen um etwas, das auf dich wartet, mitten im Verlauf. */
defineProps<{ label: string }>()
defineSlots<{ title(): unknown; default(): unknown }>()
</script>

<template>
  <section class="ask-card" tabindex="-1" :aria-label="label">
    <h2><slot name="title" /></h2>
    <slot />
  </section>
</template>

<style scoped>
.ask-card {
  margin-top: 16px;
  padding: 14px;
  background: var(--amber-bg);
  border: 1px solid var(--amber-line);
  border-radius: var(--radius-l);
}

h2 {
  margin: 0;
}
</style>

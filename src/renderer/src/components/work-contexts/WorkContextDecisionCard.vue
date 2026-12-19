<script setup lang="ts">
/**
 * Der Rahmen einer Entscheidung im Editor (M15, Tickets 55 und 61): Überschrift mit Zustand als
 * Wort, darunter der Inhalt. Neu zu vergleichen oder seit dem Vorschlag geändert: ein Strich am Rand.
 */
defineProps<{ headingId: string; label: string; state: string; changed: boolean }>()
</script>

<template>
  <article class="decision" :class="{ changed }" :aria-labelledby="headingId">
    <header class="head">
      <h3 :id="headingId">{{ label }}</h3>
      <span class="state" role="status">{{ state }}</span>
    </header>
    <slot />
  </article>
</template>

<style scoped>
.decision {
  container-type: inline-size;
  display: grid;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
}

.decision.changed {
  border-inline-start: 3px solid var(--line-accent);
}

.head {
  display: flex;
  gap: 10px;
  align-items: baseline;
}

.head h3 {
  flex: 1;
  margin: 0;
  font-size: var(--text-m);
}

.state {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>

<script setup lang="ts">
/** Zwei Fassungen eines Textes gleich breit nebeneinander, im schmalen Feld untereinander (Ticket 56). */
defineProps<{ sides: readonly { caption: string; text: string; none?: boolean }[] }>()
</script>

<template>
  <div class="pair">
    <div v-for="(side, index) in sides" :key="index" class="side">
      <span class="caption">{{ side.caption }}</span>
      <p class="copy" :class="{ none: side.none }">{{ side.text }}</p>
    </div>
  </div>
</template>

<style scoped>
.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.side {
  display: grid;
  align-content: start;
  gap: 2px;
}

.caption {
  color: var(--muted);
  font-size: var(--text-s);
}

.copy {
  margin: 0;
  padding: 6px 8px;
  border: 1px solid var(--line);
  border-radius: 6px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.copy.none {
  color: var(--muted);
}

/* Im schmalen Feld stehen die Fassungen untereinander (Container Query auf `.compare`). */
@container (max-width: 520px) {
  .pair {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

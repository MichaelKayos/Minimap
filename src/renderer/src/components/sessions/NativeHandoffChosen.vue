<script setup lang="ts">
/** Die gewählten Blöcke der Übergabe in der Vorschau: je Block die Überschrift, darunter seine Quellen. */
defineProps<{
  items: { key: string; heading: string; lines: { id: string; text: string }[] }[]
  label: string
}>()
</script>

<template>
  <ul class="chosen" :aria-label="label">
    <li v-for="item in items" :key="item.key">
      <strong>{{ item.heading }}</strong>
      <span v-for="line in item.lines" :key="line.id">{{ line.text }}</span>
    </li>
  </ul>
</template>

<style scoped>
.chosen {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.chosen li {
  display: grid;
  gap: 2px;
}
.chosen span {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>

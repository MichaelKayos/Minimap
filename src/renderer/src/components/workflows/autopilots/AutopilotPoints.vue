<script setup lang="ts">
// Ein Abschnitt des Dialogs mit einer Zeile je Punkt: „Darf ohne Rückfrage“ und „Fertig, wenn“ (workflows/76).
defineProps<{ id: string; title: string; points: readonly string[] }>()
</script>
<template>
  <section v-if="points.length" :aria-labelledby="id">
    <h2 :id="id">{{ title }}</h2>
    <ul>
      <li v-for="point in points" :key="point">{{ point }}</li>
    </ul>
  </section>
</template>
<style scoped>
h2 {
  margin: 0 0 4px;
}
ul {
  margin: 0;
  padding-left: 18px;
}
</style>

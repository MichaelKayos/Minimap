<script setup lang="ts">
/** Eine Liste eines Skill-Ziels (workflows/32): Formfehler, Hinweise oder was beim Entfernen wegfällt; leer zeigt nichts. */
defineProps<{ title: string; items: readonly string[]; code?: boolean; error?: boolean }>()
</script>
<template>
  <div v-if="items.length" class="findings" :class="{ error }">
    <span class="caption">{{ title }}</span>
    <ul>
      <li v-for="(item, i) in items" :key="i">
        <code v-if="code">{{ item }}</code>
        <template v-else>{{ item }}</template>
      </li>
    </ul>
  </div>
</template>
<style scoped>
ul {
  margin: 4px 0 0;
  padding-left: 12px;
}
code {
  font: var(--text-s) var(--mono);
  overflow-wrap: anywhere;
}
</style>

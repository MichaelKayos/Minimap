<script setup lang="ts">
defineProps<{ title: string; value: string; options: Record<string, string> }>()
const emit = defineEmits<{ choose: [key: string] }>()
</script>
<template>
  <label
    >{{ title }}
    <select :value="value" @change="emit('choose', ($event.target as HTMLSelectElement).value)">
      <option v-for="(label, key) in options" :key="key" :value="key">{{ label }}</option>
    </select>
  </label>
</template>
<style scoped>
label {
  display: grid;
  gap: 4px;
  color: var(--muted);
  font-size: var(--text-s);
  min-width: 0;
}
select {
  padding: 6px;
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  min-width: 0;
}
</style>

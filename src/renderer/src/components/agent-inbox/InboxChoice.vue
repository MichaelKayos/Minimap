<script setup lang="ts" generic="Value extends string">
/** Eine benannte Auswahl neben dem Eingabefeld: Fortsetzung oder Priorität einer Nachricht. */
defineProps<{ label: string; options: readonly Value[]; names: Readonly<Record<Value, string>> }>()
const value = defineModel<Value | undefined>()
</script>
<template>
  <label
    >{{ label }}
    <select v-model="value">
      <option v-for="key in options" :key="key" :value="key">{{ names[key] }}</option>
    </select>
  </label>
</template>
<style scoped>
label {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: var(--text-m);
  color: var(--muted);
}
select {
  font: inherit;
  color: var(--text);
  background-color: var(--inset);
  padding-inline-start: 10px;
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}
</style>

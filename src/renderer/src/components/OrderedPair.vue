<script setup lang="ts">
/**
 * Zwei Teile in wählbarer Reihenfolge, ohne eigenes Element drumherum: Die Teile
 * stehen direkt im Element des Aufrufers und behalten dessen Stile und Refs.
 * Die Reihenfolge im DOM ist auch die beim Tabben.
 */
defineProps<{ reversed: boolean }>()
defineSlots<{ first(): unknown; second(): unknown }>()
</script>

<template>
  <template v-if="reversed">
    <slot name="second" />
    <slot name="first" />
  </template>
  <template v-else>
    <slot name="first" />
    <slot name="second" />
  </template>
</template>

<script setup lang="ts">
/** Die neuen Symbole; beim Bau kommen sie nach `AppIcon.vue`. */
const paths = {
  overApp: 'M8.5 15.5h-5v-11h13v3M10 15.5l.6-2.8 5-5 2.2 2.2-5 5z',
  create: 'M3 4h14v9.5H3zM7.5 16.5h5M10 13.5v3M10 6.4v4.7M7.6 8.75h4.8',
  laser:
    'M10 8.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2ZM10 3v2.3M10 14.7V17M3 10h2.3M14.7 10H17M5 5l1.7 1.7M13.3 13.3 15 15M15 5l-1.7 1.7M6.7 13.3 5 15',
  arrow: 'M4.5 15.5 15 5M8 5h7v7'
}

defineProps<{ name: keyof typeof paths }>()
</script>

<template>
  <svg
    class="ui-icon"
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    stroke-width="1.45"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="paths[name]" />
  </svg>
</template>

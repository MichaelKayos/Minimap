<script setup lang="ts">
/**
 * Ein Abschnitt im Reiter „Tickets“ des Dialogs „Autopilot“: Überschrift mit
 * Zahl in Klammern, darunter die Zeilen (Slot) oder, ohne Zeilen, ein leiser
 * Satz. `scroll`: Die Liste scrollt ab sechs Zeilen („Als Nächstes“).
 */
defineProps<{
  name: string
  title: string
  rows: number
  count?: number
  empty?: string
  scroll?: boolean
}>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <section class="group" :aria-labelledby="`autopilot-${name}`">
    <h2 :id="`autopilot-${name}`">
      <template v-if="count === undefined">{{ title }}</template>
      <template v-else>{{ title }} <span class="count">({{ count }})</span></template>
    </h2>
    <ul v-if="rows" class="ticket-list" :class="{ scroll }">
      <slot />
    </ul>
    <p v-else class="empty">{{ empty }}</p>
  </section>
</template>

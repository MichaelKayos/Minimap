<script setup lang="ts">
/**
 * Eine Karte im Fenster „Daneben“ (SessionPicker.vue), für eine Session wie für
 * „Neue Session“ und „Neues Terminal“ (terminal/56): wählbar mit Klick, Enter
 * und Leertaste, ziehbar, solange sie nicht gesperrt ist. Inhalt, Titel und
 * Aussehen gibt das Fenster.
 */
defineProps<{ disabled: boolean; pressed: boolean }>()
const emit = defineEmits<{ choose: []; dragstart: [event: DragEvent]; dragend: [] }>()
</script>

<template>
  <article
    class="card"
    :class="{ disabled }"
    :draggable="!disabled"
    role="button"
    :tabindex="disabled ? -1 : 0"
    :aria-disabled="disabled"
    :aria-pressed="pressed"
    @click="emit('choose')"
    @keydown.enter.prevent="emit('choose')"
    @keydown.space.prevent
    @keyup.space.prevent="emit('choose')"
    @dragstart="emit('dragstart', $event)"
    @dragend="emit('dragend')"
  >
    <slot />
  </article>
</template>

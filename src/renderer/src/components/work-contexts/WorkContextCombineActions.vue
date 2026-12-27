<script setup lang="ts">
/** „Kombination übernehmen“ und „Abbrechen“ unter einem kombinierten Entwurf (M15, Tickets 55 und 61). */
defineProps<{ applyText: string; cancelText: string; disabled: boolean }>()
defineEmits<{ apply: []; cancel: [] }>()
</script>

<template>
  <div class="actions">
    <button type="button" class="button primary apply" :disabled="disabled" @click="$emit('apply')">
      {{ applyText }}
    </button>
    <button type="button" class="button cancel" @click="$emit('cancel')">{{ cancelText }}</button>
  </div>
</template>

<script setup lang="ts">
/**
 * „Zurücksetzen“ eines Profils oder aller (cli-aufrufe/50): der Knopf und davor das Wort, wenn es gescheitert ist,
 * nie ein Wort ohne Knopf.
 * `prevent`, weil der Knopf eines Profils in einem `summary` steht und es sonst auf- oder zuklappt.
 */
defineProps<{ label: string; action: string; shown: boolean; refused?: string | undefined }>()
const emit = defineEmits<{ reset: [] }>()
</script>

<template>
  <template v-if="shown">
    <span v-if="refused" class="state error" role="status">{{ refused }}</span>
    <button class="button quiet" type="button" :data-action="action" @click.prevent="emit('reset')">
      {{ label }}
    </button>
  </template>
</template>

<style scoped>
.state.error {
  color: var(--red);
  font-size: var(--text-s);
}
</style>

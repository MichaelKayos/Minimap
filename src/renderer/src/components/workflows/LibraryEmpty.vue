<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'

/** Die Bibliothek ohne Treffer: Filter zurücksetzen oder zu den Vorlagen. */
defineProps<{ text: string; filtered: boolean; templates: boolean }>()
defineEmits<{ reset: []; templates: [] }>()
const t = useMessages()
const l = computed(() => t.value.workflows.library)
</script>
<template>
  <div class="empty">
    <p>{{ text }}</p>
    <button v-if="filtered" class="button" @click="$emit('reset')">{{ l.reset }}</button>
    <button v-else-if="!templates" class="button" @click="$emit('templates')">
      {{ l.templates }}<AppIcon name="right" />
    </button>
  </div>
</template>
<style scoped>
.empty {
  text-align: center;
  color: var(--muted);
  padding: 44px 12px;
}
</style>

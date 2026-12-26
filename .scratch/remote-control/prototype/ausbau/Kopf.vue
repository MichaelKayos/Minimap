<script setup lang="ts">
/** Der Kopf einer geöffneten Ansicht: Titel, darunter ihr Stand. Nimmt den Fokus auf, wie `ViewHeader` der Handyseite. */
import { onMounted, useTemplateRef } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { texte } from './texte'

defineProps<{ title: string }>()
defineEmits<{ back: [] }>()
const heading = useTemplateRef('heading')
onMounted(() => heading.value?.focus({ preventScroll: true }))
</script>

<template>
  <header class="top sub">
    <button type="button" class="icon-button" :aria-label="texte.back" @click="$emit('back')">
      <AppIcon name="back" />
    </button>
    <div class="titles">
      <h1 ref="heading" tabindex="-1">{{ title }}</h1>
      <div class="stand"><slot /></div>
    </div>
    <slot name="end" />
  </header>
</template>

<style scoped>
.titles {
  flex: 1;
  min-width: 0;
}

h1:focus-visible {
  outline: 0;
}

.stand {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 12px;
  margin-top: 2px;
  color: var(--muted);
  font-size: var(--text-m);
}
</style>

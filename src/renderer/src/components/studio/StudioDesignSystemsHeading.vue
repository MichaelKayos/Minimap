<script setup lang="ts">
/**
 * Die Kopfzeile des Abschnitts „Designsysteme“ (design-systems/05, D14, D31,
 * D39): in der Seitenleiste ein Knopf zum Zuklappen mit der Zahl daneben,
 * wenn zugeklappt; in der Übersicht eine schlichte Überschrift. Dazu das Plus.
 */
import { useMessages } from '../../composables/use-i18n'
import { useStudioDesignSystemsStore } from '../../stores/studio-design-systems'
import AppIcon from '../ui/AppIcon.vue'

defineProps<{ overview: boolean; count: number; addOpen: boolean }>()
const emit = defineEmits<{ add: [event: MouseEvent] }>()
const t = useMessages()
const store = useStudioDesignSystemsStore()
</script>

<template>
  <div class="heading-row">
    <h3 v-if="overview" class="overview-heading">{{ t.studio.designSystems.heading }}</h3>
    <button
      v-else
      type="button"
      class="section-toggle"
      data-design-systems-toggle
      :aria-expanded="!store.collapsed"
      :title="t.studio.designSystems.toggle"
      @click="store.collapsed = !store.collapsed"
    >
      <AppIcon :name="store.collapsed ? 'right' : 'down'" />
      <span>{{ t.studio.designSystems.heading }}</span>
      <span v-if="count" class="collapsed-count">{{ count }}</span>
    </button>
    <button
      type="button"
      class="icon-button add"
      data-design-systems-add
      :aria-label="t.studio.designSystems.add"
      :title="t.studio.designSystems.add"
      :aria-expanded="addOpen"
      @click="emit('add', $event)"
    >
      <AppIcon name="plus" />
    </button>
  </div>
</template>

<style scoped>
.heading-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 8px 0 4px;
  padding: 0 10px 0 12px;
}

.overview-heading {
  margin: 0;
  padding: 0 4px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.section-toggle {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  min-height: 24px;
  padding: 0 4px;
  color: var(--muted);
  font: inherit;
  font-size: var(--text-s);
  font-weight: 600;
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.section-toggle:hover {
  color: var(--text);
}

.section-toggle:focus-visible {
  outline: 2px solid var(--accent);
}

.collapsed-count {
  font-weight: 400;
}

.add {
  width: 24px;
  height: 24px;
  min-height: 0;
  padding: 0;
}
</style>

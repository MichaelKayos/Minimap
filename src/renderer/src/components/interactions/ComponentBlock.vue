<script setup lang="ts">
/**
 * Der Baustein `component` im App-Rahmen (agent-driven-interactions/60, Q89): eine eigene Komponente aus
 * define_component, ohne Zusatzcode aus ihrer Definition gerendert. Über den Feldern stehen Titel und Version der
 * Definition, mit der diese Verwendung angelegt wurde; die Felder selbst sind ein flacher Compose-Baum
 * (`quick/component.ts`), Gegenstand, Vorschau und Aktionen zeigt der Rahmen wie bei jedem Kurztyp.
 */
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import ComposeBlock from './ComposeBlock.vue'

defineProps<{ item: FrameItem; locked?: boolean }>()
const t = useMessages()
</script>

<template>
  <div class="component-block" data-test="block-component" :data-component="item.component?.componentId">
    <p v-if="item.component" class="component-head" dir="auto">
      {{ t.interactions.componentUse.heading(item.component.title, item.component.version) }}
    </p>
    <ComposeBlock :item="item" :locked="locked" />
  </div>
</template>

<style scoped>
.component-block {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.component-head {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>

<script setup lang="ts">
/**
 * Die Textalternative einer C4-Sicht (agent-driven-interactions/50): Elemente nach Grenze mit Art, Technik und
 * Aufgabe als wählbare Knöpfe, darunter jede Verbindung gerichtet mit Aktion und Protokoll; im Ablauf als geordnete
 * Liste nach Schritt. Sie liest dieselbe aufgelöste Sicht wie die Zeichnung (`c4-text.ts`).
 */
import { computed } from 'vue'
import type { C4View } from '../../../../shared/interactions/c4/model'
import { useMessages } from '../../composables/use-i18n'
import type { C4TextAlternative } from '../../interactions/c4-text'

const props = defineProps<{ text: C4TextAlternative; view: C4View; selectedId?: string | undefined }>()
const emit = defineEmits<{ select: [elementId: string] }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.architecture)
/** Im Ablauf eine geordnete Liste, sonst eine einfache. */
const linkList = computed(() => (props.view.kind === 'dynamic' ? 'ol' : 'ul'))

type TextGroup = C4TextAlternative['groups'][number]
type TextItem = TextGroup['elements'][number]

function groupKey(group: TextGroup): string {
  return group.boundary?.id ?? ''
}

/** Art, Technik und Instanz eines Elements, wie die Zeile sie zeigt. */
function detailOf(item: TextItem): string {
  const parts = [t.value.elementKind[item.element.kind]]
  if (item.element.technology) parts.push(item.element.technology)
  if (item.instanceOf) parts.push(t.value.runs(item.instanceOf.label))
  return parts.join(' · ')
}
</script>

<template>
  <div class="c4-text" role="group" :aria-label="t.textOf(view.title)" data-test="c4-text">
    <section v-for="group in text.groups" :key="groupKey(group)" class="c4-text-group">
      <h4>
        <template v-if="group.boundary">
          {{ group.boundary.label }} <span class="muted">{{ t.elementKind[group.boundary.kind] }}</span>
        </template>
        <template v-else>{{ t.outside }}</template>
      </h4>
      <ul class="compact-list">
        <li v-for="item in group.elements" :key="item.element.id">
          <button
            type="button"
            class="text-element"
            :aria-pressed="selectedId === item.element.id"
            :data-c4-element="item.element.id"
            data-test="c4-element"
            @click="emit('select', item.element.id)"
          >
            <strong>{{ item.element.label }}</strong>
            <span class="muted">{{ detailOf(item) }}</span>
            <span>{{ item.element.description }}</span>
            <span v-if="!item.element.source" class="assumption">{{ t.assumption }}</span>
          </button>
        </li>
      </ul>
    </section>
    <section v-if="text.links.length" class="c4-text-group">
      <h4>{{ t.connections }}</h4>
      <component :is="linkList" class="links" data-test="c4-text-links">
        <li v-for="link in text.links" :key="link.index" data-test="c4-text-link">
          {{ t.link(link.from.label, link.to.label, link.label, link.protocol) }}
        </li>
      </component>
    </section>
  </div>
</template>

<style scoped>
.c4-text {
  display: grid;
  gap: 12px;
  min-width: 0;
}
.c4-text-group {
  display: grid;
  gap: 4px;
}
h4 {
  margin: 0;
  font-size: var(--text-s);
}
.text-element {
  display: grid;
  gap: 2px;
  width: 100%;
  padding: 6px 8px;
  color: var(--text);
  font: inherit;
  text-align: start;
  overflow-wrap: anywhere;
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-s);
  cursor: pointer;
}
.text-element:hover {
  background: var(--hover);
}
.text-element[aria-pressed='true'] {
  background: var(--selected);
  border-color: var(--line-accent);
}
.links {
  display: grid;
  gap: 2px;
  margin: 0;
  padding-inline-start: 20px;
  overflow-wrap: anywhere;
}
.muted {
  color: var(--muted);
  font-size: var(--text-s);
}
.assumption {
  color: var(--amber);
  font-size: var(--text-s);
}
</style>

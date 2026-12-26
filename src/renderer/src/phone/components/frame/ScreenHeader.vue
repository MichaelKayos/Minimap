<script setup lang="ts">
/**
 * Die Titelleiste jeder Ansicht: links zurück, daneben der Name mit seinem Stand, rechts die Aktionen in einer Kapsel.
 * Beim Öffnen geht der Fokus auf den Namen.
 */
import { onMounted, useTemplateRef } from 'vue'
import AppIcon from '../../../components/ui/AppIcon.vue'
import { useRemoteText } from '../../composables/use-remote-text'

const props = defineProps<{
  title: string
  /** Der Reiter selbst: nichts, wohin es zurückginge. Mit `pick` wechselt der Name auf Tippen. */
  root?: boolean
  /** Der Name darf auch über seinem Stand zwei Zeilen haben. */
  long?: boolean
}>()
defineEmits<{ back: [] }>()
const slots = defineSlots<{ default?(): unknown; pick?(): unknown; end?(): unknown }>()
const t = useRemoteText()
const heading = useTemplateRef('heading')
// Der Reiter selbst öffnet sich nicht: Beim Laden der Seite bleibt der Fokus, wo er ist.
onMounted(() => props.root || heading.value?.focus())
</script>

<template>
  <header class="top" :class="{ root, long }">
    <div v-if="!root" class="capsule">
      <button type="button" class="icon-button back" :aria-label="t.back" @click="$emit('back')">
        <AppIcon name="left" />
      </button>
    </div>
    <div class="name">
      <div class="title">
        <h1 ref="heading" tabindex="-1">{{ title }}</h1>
        <AppIcon v-if="slots.pick" class="picks" name="down" />
      </div>
      <div v-if="slots.default" class="line"><slot /></div>
      <!-- Ein Auswahlfeld, unsichtbar über Name und Stand: Es öffnet die Liste des Handys. -->
      <slot name="pick" />
    </div>
    <div v-if="slots.end" class="capsule"><slot name="end" /></div>
  </header>
</template>

<style scoped>
.top {
  display: flex;
  flex: none;
  gap: 10px;
  align-items: center;
  min-height: 54px;
  box-sizing: border-box;
  padding: 2px 12px 6px;
}

.root {
  padding-left: 16px;
}

.capsule {
  display: flex;
  flex: none;
  overflow: clip;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-round);
}

/* Fehlt jede Aktion, bliebe ein leerer Rahmen. */
.capsule:not(:has(button)) {
  display: none;
}

.capsule :deep(button) {
  color: var(--text);
  background: transparent;
  border: 0;
  border-radius: var(--radius-round);
}

.capsule :deep(button):focus-visible {
  outline-offset: -3px;
}

.capsule :deep(button:disabled) {
  color: var(--hidden);
}

.name {
  position: relative;
  flex: 1;
  min-width: 0;
}

.title {
  display: flex;
  gap: 4px;
  align-items: center;
}

h1 {
  display: -webkit-box;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  font-size: var(--text-l);
  font-weight: 700;
  line-height: 1.25;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.root h1 {
  font-size: var(--text-page);
}

/* Mit einem Stand darunter bleibt dem Namen eine Zeile. */
.top:not(.long) .name:has(.line) h1,
:global(:root[data-low='true'] .remote .top.long h1) {
  -webkit-line-clamp: 1;
}

.picks {
  color: var(--muted);
}

.name :slotted(select) {
  position: absolute;
  inset: 0;
  width: 100%;
  opacity: 0;
  cursor: pointer;
}

.name:has(select:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
  border-radius: var(--radius-m);
}

.line {
  display: flex;
  gap: 10px;
  align-items: center;
  min-width: 0;
  color: var(--muted);
  font-size: var(--text-m);
  white-space: nowrap;
}

/* Wenig Höhe, quer oder neben der Tastatur: Der Verlauf braucht den Platz. */
:global(:root[data-low='true'] .remote .top) {
  min-height: 48px;
  padding-block: 1px;
}
</style>

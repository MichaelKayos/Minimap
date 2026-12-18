<script setup lang="ts">
/**
 * Ein Prototyp im Reiter „Studio“ (Q17, wie im Clickdummy): Name, Quelle und
 * die Session mit Statuswort, rechts die Zahl offener Rückmeldungen. Klick und
 * Enter öffnen, ⋯, Rechtsklick und Umschalt+F10 zeigen das Menü. Eine neuere
 * Fassung steht mit „Mit neuerer Version gespeichert“ statt der Quelle.
 */
import { useMessages } from '../../composables/use-i18n'
import { statusClass } from '../../sessions/status'
import type { StudioRow } from '../../studio/studio-rows'
import AppIcon from '../ui/AppIcon.vue'

defineProps<{ row: StudioRow; current: boolean }>()
const emit = defineEmits<{ open: []; menu: [x: number, y: number, opener: HTMLElement] }>()
const t = useMessages()

function menuAt(event: MouseEvent): void {
  emit('menu', event.clientX, event.clientY, event.currentTarget as HTMLElement)
}

function menuFromButton(event: MouseEvent): void {
  const button = event.currentTarget as HTMLElement
  const box = button.getBoundingClientRect()
  emit('menu', box.left, box.bottom + 4, button)
}

function keydown(event: KeyboardEvent): void {
  const item = event.currentTarget as HTMLElement
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    emit('open')
  } else if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
    event.preventDefault()
    const box = item.getBoundingClientRect()
    emit('menu', box.left + 24, box.bottom, item)
  }
}
</script>

<template>
  <li
    class="prototype"
    :class="{ current, 'read-only': row.readOnly }"
    tabindex="0"
    data-studio-prototype
    :data-id="row.id"
    :aria-current="current || undefined"
    @click="emit('open')"
    @keydown="keydown"
    @contextmenu.prevent="menuAt"
  >
    <span class="name" :title="row.name">{{ row.name }}</span>
    <button
      type="button"
      class="icon-button more"
      tabindex="-1"
      :aria-label="t.studio.menu.label(row.name)"
      :title="t.studio.menu.label(row.name)"
      @click.stop="menuFromButton"
    >
      <AppIcon name="more" />
    </button>
    <span class="line source" :title="row.source">{{ row.source }}</span>
    <span class="line session" :class="statusClass(row.status)" :title="row.statusWord">
      <span v-if="row.hasSession" class="status-dot" aria-hidden="true"></span>
      <span class="session-title">{{ row.session }}</span>
      <span v-if="row.statusWord" class="status-word">{{ row.statusWord }}</span>
      <span v-if="row.openNotes" class="open">{{ row.openNotes }}</span>
    </span>
  </li>
</template>

<style scoped>
.prototype {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 1px 6px;
  min-width: 0;
  padding: 6px 8px;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.prototype:hover {
  background: var(--hover);
}

.prototype.current {
  background: var(--selected);
}

.prototype:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.name {
  overflow: hidden;
  font-size: var(--text-m);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Nur in der ersten Zeile: über zwei Zeilen gespannt schob es die Quelle in eine dritte und ließ eine Lücke. */
.more {
  grid-row: 1;
  grid-column: 2;
  align-self: center;
  width: 22px;
  height: 22px;
  min-height: 0;
  margin-block: -2px;
  padding: 0;
  opacity: 0;
}

.prototype:hover .more,
.prototype:focus-within .more,
.prototype.current .more {
  opacity: 1;
}

.line {
  grid-column: 1 / -1;
  display: flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

.source {
  display: block;
  overflow: hidden;
  font-family: var(--mono);
  text-overflow: ellipsis;
}

.session-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.status-word {
  flex: none;
}

.open {
  flex: none;
  margin-inline-start: auto;
}

.read-only .source {
  font-family: inherit;
}
</style>

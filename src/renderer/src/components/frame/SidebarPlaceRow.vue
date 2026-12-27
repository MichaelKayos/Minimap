<script setup lang="ts">
/**
 * Eine Zeile von `SidebarPlaceList.vue`: der Pfeil eines Zweigs, was der Bereich voranstellt (`prefix`), Symbol, Titel
 * und rechts Wort oder Zahl. Klick, Kontextmenü und Tasten hört die Liste; nur der Pfeil meldet `toggle` selbst.
 */
import type { placeListView } from '../../frame/sidebar-place-view'
import AppIcon from '../ui/AppIcon.vue'

defineProps<{ row: ReturnType<typeof placeListView>[number]['rows'][number] }>()
const emit = defineEmits<{ toggle: [] }>()
</script>

<template>
  <li class="row side-row" v-bind="row.attrs" :data-expanded="row.toggle?.expanded">
    <button
      v-if="row.toggle"
      type="button"
      class="branch"
      tabindex="-1"
      :aria-expanded="row.toggle.expanded"
      :aria-label="row.toggle.label"
      @click.stop="emit('toggle')"
    >
      <AppIcon :name="row.toggle.expanded ? 'down' : 'right'" class="small" />
    </button>
    <slot name="prefix" />
    <AppIcon v-if="row.icon" :name="row.icon" class="small" />
    <span class="title">{{ row.title }}</span>
    <span v-if="row.meta" class="meta" :class="row.metaClass">{{ row.meta }}</span>
  </li>
</template>

<style scoped>
/* Darstellung der Zeile: gemeinsame Regel in styles/components.css; Text bei 16 px. */
.row {
  --depth: 0;
  height: 30px;
}

.row :deep(.ui-icon) {
  flex: none;
  color: var(--muted);
}

.title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Ein langes Wort, etwa ein Ordner, lässt dem Titel die Hälfte. */
.meta {
  flex: none;
  max-width: 50%;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--muted);
  font-size: var(--text-s);
}

/* Der Pfeil eines Zweigs: klein, ohne eigenen Rahmen, vor dem Symbol. */
.branch {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 16px;
  height: 16px;
  margin: 0 -2px 0 -6px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--muted);
  cursor: pointer;
}

/* Das Statuswort in seiner Farbe (`sessions/status.css`), immer mit Wort. */
.meta.status-needs-you,
.meta.status-running,
.meta.status-free {
  color: var(--status-color);
  font-weight: 600;
}
</style>

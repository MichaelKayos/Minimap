<script setup lang="ts">
/**
 * Ein Designsystem im Abschnitt „Designsysteme“ (design-systems/05, D36, wie
 * im Clickdummy): oben Name, „Standard“ und ⋯; darunter die Session mit
 * Statuswort und die Zustände („n geändert“, „Tokens ungültig“, „Im Worktree
 * geändert“, „→ Datei“). Die Zahl der Prototypen steht im Tooltip. Klick und
 * Enter öffnen, ⋯, Rechtsklick und Umschalt+F10 zeigen das Menü.
 */
import { useMessages } from '../../composables/use-i18n'
import { rowMenuEvents } from '../../menus/row-menu-keys'
import { statusClass } from '../../sessions/status'
import type { DesignSystemRow } from '../../studio/design-system-rows'
import AppIcon from '../ui/AppIcon.vue'

defineProps<{ row: DesignSystemRow; current: boolean }>()
const emit = defineEmits<{ open: []; menu: [x: number, y: number, opener: HTMLElement] }>()
const t = useMessages()

const { menuAt, menuFromButton, keydown } = rowMenuEvents(emit)
</script>

<template>
  <li
    class="system"
    :class="{ current }"
    tabindex="0"
    data-studio-design-system
    :data-id="row.id"
    :aria-current="current || undefined"
    :title="t.studio.designSystems.linkedCount(row.linked)"
    @click="emit('open')"
    @keydown="keydown"
    @contextmenu.prevent="menuAt"
  >
    <span class="name" :title="row.name">{{ row.name }}</span>
    <span v-if="row.isDefault" class="default">{{ t.studio.designSystems.isDefault }}</span>
    <button
      type="button"
      class="icon-button more"
      tabindex="-1"
      :aria-label="t.studio.designSystems.menuLabel(row.name)"
      :title="t.studio.designSystems.menuLabel(row.name)"
      @click.stop="menuFromButton"
    >
      <AppIcon name="more" />
    </button>
    <span class="line" :class="statusClass(row.status)">
      <span v-if="row.hasSession" class="status-dot" aria-hidden="true"></span>
      <span class="session-title">{{ row.session }}</span>
      <span v-if="row.statusWord" class="fact status-word">{{ row.statusWord }}</span>
      <span v-if="row.changed" class="fact strong" data-changed>
        {{ t.studio.designSystems.outdatedCount(row.changed) }}
      </span>
      <span v-if="row.invalid" class="fact problem" :title="row.invalid" data-invalid>
        {{ t.studio.designSystems.invalid }}
      </span>
      <span v-if="row.calm" class="fact" data-calm>{{ row.calm }}</span>
      <span v-if="row.worktree" class="fact" :title="row.worktree" data-worktree>
        {{ t.studio.designSystems.inWorktree }}
      </span>
      <span v-if="row.linkedFile" class="fact file" :title="row.linkedFile">→ {{ row.linkedFile }}</span>
    </span>
  </li>
</template>

<style scoped>
.system {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: 1px 6px;
  align-items: center;
  min-width: 0;
  padding: 6px 8px;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.system:hover {
  background: var(--hover);
}

.system.current {
  background: var(--selected);
}

.system:focus-visible {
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

.default {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.more {
  grid-column: 3;
  width: 22px;
  height: 22px;
  min-height: 0;
  margin-block: -2px;
  padding: 0;
  opacity: 0;
}

.system:hover .more,
.system:focus-within .more,
.system.current .more {
  opacity: 1;
}

/* Zwei Zeilen (D36); nur viele Zustände brechen in eine dritte um, der Session-Titel bleibt ganz lesbar. */
.line {
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  gap: 1px 6px;
  align-items: center;
  min-width: 0;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

.session-title {
  flex: 0 1 auto;
  min-width: 0;
  max-width: calc(100% - 13px);
  overflow: hidden;
  text-overflow: ellipsis;
}

.fact {
  flex: none;
}

.strong {
  color: var(--text);
  font-weight: 600;
}

.file {
  font-family: var(--mono);
}

.problem {
  color: var(--red);
  font-weight: 600;
}
</style>

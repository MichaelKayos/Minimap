<script setup lang="ts">
/**
 * Abschnitt „Designsysteme“ in der linken Seitenleiste des Studios (D13, D14): einklappbar; je Designsystem Name,
 * „Standard“, darunter in einer Zeile Session mit Statuswort, „n geändert“ und Zustände (D36); die Zahl der Prototypen im Tooltip.
 * Ab sieben Einträgen nur Standard, Offenes und Auffälliges, dazu „Alle anzeigen (n)“ (F2). Darunter vorhandene
 * DESIGN.md als „Nicht eingerichtet“ mit „Einrichten …“. Plus und Menü erreichen auch Tastatur (F8).
 */
import { computed, ref } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import ContextMenu from '@src/renderer/src/components/ui/ContextMenu.vue'
import type { MenuItem } from '@src/renderer/src/menus/menu-items'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import { useModel, type DesignSystem } from './model'

const { model, t } = useModel()
const s = model.state
const cap = 5
const menu = ref<{ id: number; target: string | null; x: number; y: number }>()
let count = 0

const notable = (x: DesignSystem) =>
  x.id === s.defaultId || x.id === s.active || !!x.invalid || !!x.worktree || model.outdated(x.id).length > 0 || x.session?.status === 'needs-you'
const visible = computed(() => {
  const all = model.sortedSystems()
  if (s.showAll || all.length <= cap + 1) return all
  const first = all.filter(notable)
  return [...first, ...all.filter((x) => !first.includes(x))].slice(0, Math.max(cap, first.length))
})
const hidden = computed(() => s.systems.length - visible.value.length)

function showMenuAt(target: string | null, x: number, y: number): void {
  menu.value = { id: ++count, target, x, y }
}
function menuFrom(target: string | null, event: MouseEvent): void {
  if (event.type === 'contextmenu') return showMenuAt(target, event.clientX, event.clientY)
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  showMenuAt(target, box.left, box.bottom + 4)
}
function keydown(id: string, event: KeyboardEvent): void {
  const item = event.currentTarget as HTMLElement
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    model.open(id)
  } else if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
    event.preventDefault()
    const box = item.getBoundingClientRect()
    showMenuAt(id, box.left + 24, box.bottom)
  }
}

const items = computed<MenuItem[]>(() => {
  const target = menu.value?.target
  if (target === null) {
    return [
      { id: 'ds-describe', label: t.create.describe, run: () => (s.dialog = { kind: 'describe' }) },
      { id: 'ds-derive', label: t.create.derive, run: () => (s.dialog = { kind: 'derive' }) },
      { id: 'ds-import', label: t.create.import, run: () => (s.dialog = { kind: 'import' }), separated: true },
      {
        id: 'ds-duplicate',
        label: t.create.duplicate,
        run: () => (s.dialog = { kind: 'duplicate', from: s.defaultId ?? s.systems[0]?.id ?? '' }),
        disabled: !s.systems.length
      }
    ]
  }
  const id = target ?? ''
  const isDefault = s.defaultId === id
  return [
    { id: 'ds-open', label: t.menu.open, run: () => model.open(id) },
    { id: 'ds-default', label: t.menu.makeDefault, run: () => model.makeDefault(id), disabled: isDefault },
    { id: 'ds-dup', label: t.menu.duplicate, run: () => (s.dialog = { kind: 'duplicate', from: id }) },
    {
      id: 'ds-remove',
      label: t.menu.remove,
      run: () => (s.dialog = { kind: 'delete', id }),
      disabled: isDefault,
      title: isDefault ? t.menu.defaultLocked : undefined,
      danger: true,
      separated: true
    }
  ]
})
const menuLabel = computed(() => {
  const target = menu.value?.target
  return target ? t.menuLabel(model.system(target)?.name ?? '') : t.add
})
</script>

<template>
  <div class="heading-row">
    <button type="button" class="section-toggle" :aria-expanded="s.sectionOpen" :title="t.toggle" @click="s.sectionOpen = !s.sectionOpen">
      <AppIcon :name="s.sectionOpen ? 'down' : 'right'" />
      <span>{{ t.heading }}</span>
      <span v-if="!s.sectionOpen" class="collapsed-count">{{ s.systems.length }}</span>
    </button>
    <button type="button" class="icon-button add" :aria-label="t.add" :title="t.add" :aria-expanded="menu?.target === null" @click="menuFrom(null, $event)">
      <AppIcon name="plus" />
    </button>
  </div>
  <template v-if="s.sectionOpen">
    <div v-if="!s.systems.length" class="empty">
      <span>{{ t.empty }}</span>
      <button type="button" class="button" @click="menuFrom(null, $event)">{{ t.add }}</button>
    </div>
    <ul class="side-items" :aria-label="t.heading">
      <li
        v-for="system in visible"
        :key="system.id"
        class="system"
        :class="{ current: s.active === system.id }"
        tabindex="0"
        :aria-current="s.active === system.id || undefined"
        :title="t.linkedCount(model.linked(system.id).length)"
        @click="model.open(system.id)"
        @keydown="keydown(system.id, $event)"
        @contextmenu.prevent="menuFrom(system.id, $event)"
      >
        <span class="name" :title="system.name">{{ system.name }}</span>
        <span v-if="s.defaultId === system.id" class="default">{{ t.isDefault }}</span>
        <button type="button" class="icon-button more" tabindex="-1" :aria-label="t.menuLabel(system.name)" @click.stop="menuFrom(system.id, $event)">
          <AppIcon name="more" />
        </button>
        <span class="line" :class="statusClass(system.session?.status)">
          <span v-if="system.session" class="status-dot" aria-hidden="true"></span>
          <span class="session-title">{{ system.session?.title ?? t.rowState.noSession }}</span>
          <span v-if="system.session" class="fact status-word">{{ sessionStatusWord(system.session.status) }}</span>
          <span v-if="model.outdated(system.id).length" class="fact strong">{{ t.outdatedCount(model.outdated(system.id).length) }}</span>
          <span v-if="system.invalid" class="fact problem" :title="system.invalid">{{ t.invalid }}</span>
          <span v-if="system.worktree" class="fact" :title="system.worktree">{{ t.inWorktree }}</span>
          <span v-if="system.linkedFile" class="fact file" :title="system.linkedFile">→ {{ system.linkedFile }}</span>
        </span>
      </li>
    </ul>
    <button v-if="hidden > 0 || s.showAll" type="button" class="button quiet show-all" @click="s.showAll = !s.showAll">
      {{ s.showAll ? t.showLess : t.showAll(s.systems.length) }}
    </button>
    <template v-if="s.unset.length">
      <h4 class="side-section unset-heading">{{ t.unset }}</h4>
      <ul class="side-items">
        <li v-for="file in s.unset" :key="file" class="unset" data-studio-unset>
          <span class="path" :title="file">{{ file }}</span>
          <button type="button" class="button quiet set-up" @click="s.dialog = { kind: 'link', file }">{{ t.setUp }}</button>
        </li>
      </ul>
    </template>
  </template>
  <ContextMenu v-if="menu" :key="menu.id" :items="items" :x="menu.x" :y="menu.y" :label="menuLabel" @close="menu = undefined" />
</template>

<style scoped>
.heading-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 8px 0 4px;
  padding: 0 10px 0 12px;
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

.empty {
  display: grid;
  gap: 8px;
  justify-items: start;
  padding: 4px 16px 12px;
  color: var(--muted);
}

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

.show-all {
  margin: -8px 16px 8px;
  padding-inline: 4px;
  color: var(--muted);
}

.unset-heading {
  margin-top: 0;
}

.unset {
  display: flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
  padding: 1px 4px 1px 8px;
  border-radius: var(--radius-s);
}

.unset:hover {
  background: var(--hover);
}

.path {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.set-up {
  flex: none;
  height: 24px;
  min-height: 0;
  padding: 0 6px;
}
</style>

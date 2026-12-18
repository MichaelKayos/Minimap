<script setup lang="ts">
/**
 * Eine Liste der Seitenleiste unter einem Bereich mit Seite (app-rahmen/70, Clickdummy
 * Variante D, `placeListRow`): je Eintrag Symbol, Titel und rechts ein Wort oder eine
 * Zahl, bündig auf der Linie bei 16 px. Die Liste ist ein Tabstopp: ↑/↓, Pos1 und Ende
 * wandern, Enter oder ein Klick öffnet. Vorleser hören Titel und Wort. Leer steht, was
 * der Bereich mitgibt (`empty`): meist ein Wort; Workflows behalten den Satz ihrer Seite
 * (app-rahmen/71). Die Zeilen kommen aus `frame/sidebar-lists.ts`.
 *
 * Statt `rows` nimmt sie auch Abschnitte (`groups`) mit Überschrift, etwa „Braucht dich“
 * in der Inbox, und Zeilen mit Einzug (`depth`), etwa Läufe unter ihrem Workflow
 * (app-rahmen/71). Über alle Abschnitte bleibt es ein Tabstopp.
 *
 * Rechtsklick, die Kontextmenütaste und Umschalt+F10 an einer Zeile melden `menu`, etwa für
 * Umbenennen und Löschen eines gespeicherten Workspace; wer kein Menü hat, hört nicht hin.
 */
import { computed, ref, useId, useTemplateRef } from 'vue'
import type { SideListGroup, SideListRow } from '../../frame/sidebar-lists'
import { placeListView } from '../../frame/sidebar-place-view'
import { focusNextEntry } from '../../menus/roving-focus'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{
  rows?: readonly SideListRow[]
  groups?: readonly SideListGroup[]
  label: string
  empty: string
  /** Was `aria-current` am offenen Eintrag sagt; die Gliederung der Einstellungen nennt `location` (app-rahmen/75). */
  currentToken?: 'true' | 'location'
}>()
const emit = defineEmits<{ open: [key: string]; menu: [key: string, opener: HTMLElement] }>()

const list = useTemplateRef('list')
const id = useId()

/** Zuletzt fokussiert: trägt die eine Tab-Stelle, solange es den Eintrag gibt (`frame/sidebar-place-view.ts`). */
const focusedKey = ref<string>()
/** Die Abschnitte mit allem, was das Template bindet; leer ohne eine Zeile. */
const shown = computed(() =>
  placeListView(
    { rows: props.rows, groups: props.groups },
    { id, label: props.label, focusedKey: focusedKey.value, currentToken: props.currentToken }
  )
)

const items = (): HTMLElement[] => [...(list.value?.querySelectorAll<HTMLElement>('li[data-key]') ?? [])]

function rememberFocus(event: FocusEvent): void {
  const key = (event.target as HTMLElement).closest<HTMLElement>('li[data-key]')?.dataset['key']
  if (key !== undefined) focusedKey.value = key
}

/** Die Kontextmenütaste oder Umschalt+F10 an einer Zeile. */
const menuKey = (event: KeyboardEvent): boolean =>
  event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !event.altKey && !event.ctrlKey)

function onKeydown(event: KeyboardEvent): void {
  const item = event.target as HTMLElement
  if (item.matches('li[data-key]') && menuKey(event)) {
    event.preventDefault()
    emit('menu', item.dataset['key']!, item)
    return
  }
  if (!item.matches('li[data-key]') || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.key === 'Enter') {
    event.preventDefault()
    emit('open', item.dataset['key']!)
    return
  }
  focusNextEntry(event, items(), item)
}

/** Der Fokus auf die Tab-Stelle der Liste, etwa beim Öffnen der Schublade. */
function focusList(): void {
  list.value?.querySelector<HTMLElement>('li[tabindex="0"]')?.focus()
}

defineExpose({ focusList })
</script>

<template>
  <div ref="list" class="scroller" @keydown="onKeydown" @focusin="rememberFocus">
    <p v-if="!shown.length" class="side-empty">{{ empty }}</p>
    <template v-for="group in shown" :key="group.key">
      <h3 v-if="group.heading" :id="group.heading.id" class="side-section" :class="group.heading.class">
        {{ group.heading.text }}
      </h3>
      <ul class="side-items" v-bind="group.list">
        <li
          v-for="row in group.rows"
          :key="row.key"
          class="row side-row"
          v-bind="row.attrs"
          @click="emit('open', row.key)"
          @contextmenu.prevent="emit('menu', row.key, $event.currentTarget as HTMLElement)"
        >
          <slot name="prefix" :row="row" />
          <AppIcon v-if="row.icon" :name="row.icon" class="small" />
          <span class="title">{{ row.title }}</span>
          <span v-if="row.meta" class="meta" :class="row.metaClass">{{ row.meta }}</span>
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.scroller {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

/* Wie die anderen leeren Listen der Seitenleiste: ein Wort auf der Linie bei 16 px. */
.side-empty {
  margin: 0;
  padding: 18px 16px;
  color: var(--muted);
  font-size: var(--text-m);
}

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

.meta {
  flex: none;
  color: var(--muted);
  font-size: var(--text-s);
}

/* Die Überschrift eines Abschnitts als Statuswort, etwa „Braucht dich“ in Amber. */
.side-section.status-needs-you {
  color: var(--status-color);
}

/* Das Statuswort in seiner Farbe (`sessions/status.css`), immer mit Wort. */
.meta.status-needs-you,
.meta.status-running,
.meta.status-free {
  color: var(--status-color);
  font-weight: 600;
}
</style>

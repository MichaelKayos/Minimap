<script setup lang="ts">
/**
 * „Filtern“ in der Kopfzeile von Sessions (app-rahmen/72, Plan `seitenleiste.md`,
 * Entscheidungen 7, 9 und 10; Clickdummy Variante D, `filterMenu`): ein Symbolknopf mit
 * Menü. Status mit vier Häkchen, dann Anbieter, Art und Konto mit je einer Wahl, je Eintrag
 * die Zahl (`sessions/session-filter-menu.ts`). Am Ende „Anzeige“ mit „Gruppiert“ und „Ohne
 * Gruppierung“ (app-rahmen/73): ohne Zahl, steht immer und zählt nicht als Filter. Die Wahl
 * liegt im Store `session-filters`, den auch die Seiten lesen. Ist ein Filter gesetzt, steht das Symbol in Akzentfarbe und
 * „Filter aktiv“ im Namen.
 *
 * Tastatur wie die Menüs an einem Knopf (`usePopupMenu`): Enter, Leertaste oder Pfeil runter
 * öffnen, die Pfeile laufen über alle Gruppen und überspringen Überschriften und Linien,
 * Leertaste und Enter haken an und lassen das Menü offen; Escape und Tab schließen und geben
 * den Fokus an den Knopf, ein Klick daneben schließt.
 */
import { computed, nextTick, onScopeDispose, ref, useId, watch } from 'vue'
import { storeToRefs } from 'pinia'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { useNow } from '../../composables/use-now'
import { usePopupMenu } from '../../composables/use-popup-menu'
import { droppedFilters, filterMenu, menuSections, shownGroups } from '../../sessions/session-filter-menu'
import { sessionsInTree } from '../../sessions/session-tree'
import { useAccountsStore } from '../../stores/accounts'
import { useSessionFilters } from '../../stores/session-filters'
import { useSessionsStore } from '../../stores/sessions'
import { placeWithoutAnchor } from '../../terminal/anchor-placement'
import AppIcon from '../ui/AppIcon.vue'
import SessionFilterItem from './SessionFilterItem.vue'

const filters = useSessionFilters()
const sessions = useSessionsStore()
const accounts = useAccountsStore()
const now = useNow()
const t = useMessages()
const words = computed(() => t.value.sessionFilters)
const menuId = useId()

const root = ref<HTMLElement>()
const toggle = ref<HTMLButtonElement>()
const menu = ref<HTMLElement>()
/** Die Einträge in der Reihenfolge des Menüs; Überschriften und Linien zählen nicht. */
const items = (): HTMLElement[] => [...(menu.value?.querySelectorAll<HTMLElement>('.menu-item') ?? [])]
const { menuOpen } = storeToRefs(filters)
onScopeDispose(filters.handleButtonFocus(() => toggle.value?.focus()))
const { open, hide, onToggleKey, onMenuKey } = usePopupMenu(root, toggle, {
  items,
  show: (focus) => show(focus === 'last' ? 'last' : 'first'),
  open: menuOpen
})

/**
 * Gezählt wird, was der Baum mit der Wahl zeigte: ohne Archivierte und alte Beendete, und
 * wie dort erst gefiltert, dann gewählt. Welche Gruppen stehen, sagt der ungefilterte Baum.
 */
const inTree = (list: readonly Session[]) => sessionsInTree(list, now.value)
const groups = computed(() => shownGroups(inTree(sessions.sessions ?? []), accounts.names))

const view = computed(() => filterMenu(sessions.sessions ?? [], filters.selection, inTree, accounts.names))
/** Die Gruppen des Menüs: Status, dann Anbieter, Art und Konto, soweit sie stehen, zuletzt „Anzeige“. */
const sections = computed(() =>
  menuSections(view.value, t.value, filters.grouping, {
    toggleStatus: (status) => filters.toggleStatus(status),
    choose: (key, value) => Object.assign(filters.selection, { [key]: value }),
    setGrouping: (value) => (filters.grouping = value)
  })
)

const label = computed(() => words.value.button(filters.active))

/** Das Menü nennt der Knopf nur, solange es offen ist. */
const controls = computed(() => (open.value ? menuId : undefined))

/** Ein Klick auf den Knopf schließt das offene Menü und öffnet es sonst mit dem Fokus auf dem ersten Eintrag. */
function toggleMenu(): void {
  if (open.value) hide(false)
  else show('first')
}

/** Mit welchem Eintrag das Menü beim nächsten Öffnen den Fokus nimmt. */
let focusAt: 'first' | 'last' = 'first'
function show(at: 'first' | 'last'): void {
  focusAt = at
  open.value = true
}

/** Lang: höchstens bis kurz über den Fensterrand, dann rollt die Liste im Menü. */
function place(): void {
  const box = menu.value
  const anchor = toggle.value
  if (!box || !anchor) return
  box.style.maxHeight = `${Math.max(160, window.innerHeight - anchor.getBoundingClientRect().bottom - 12)}px`
  placeWithoutAnchor(box, anchor, { align: 'end' })
}

// Knopf und Chip öffnen das Menü über denselben Zustand; der Fokus geht auf einen Eintrag.
watch(open, async (shown) => {
  if (!shown) return
  await nextTick()
  place()
  const list = items()
  ;(focusAt === 'last' ? list.at(-1) : list[0])?.focus()
  focusAt = 'first'
})

/** Tab schließt wie Escape und gibt den Fokus an den Knopf. */
function onKey(event: KeyboardEvent): void {
  if (event.key !== 'Tab') return onMenuKey(event)
  event.preventDefault()
  hide(true)
}

/** „Filter löschen“: Der Eintrag fällt weg, der Fokus geht auf den ersten Status. */
async function clearAll(): Promise<void> {
  filters.clear()
  await nextTick()
  items()[0]?.focus()
}

// Eine ausgeblendete Gruppe hält keinen Filter. Nur wenn sich die Gruppen ändern, damit ein
// Wert, den eine Seite setzt, bis dahin bleibt.
watch(
  () => (sessions.sessions ? JSON.stringify([...groups.value]) : undefined),
  (shape) => {
    const dropped = shape === undefined ? undefined : droppedFilters(filters.selection, groups.value)
    if (dropped) Object.assign(filters.selection, dropped)
  },
  { immediate: true }
)
</script>

<template>
  <div ref="root" class="session-filter-menu">
    <button
      ref="toggle"
      type="button"
      class="icon-button square"
      :class="{ 'filter-on': filters.active }"
      data-action="filter"
      :aria-label="label"
      :title="label"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="controls"
      @click="toggleMenu"
      @keydown="onToggleKey"
    >
      <AppIcon name="filter" />
    </button>
    <div v-if="open" ref="menu" class="menu popup-menu" @keydown="onKey">
      <div :id="menuId" class="menu-items" role="menu" :aria-label="words.filters">
        <template v-for="(section, at) in sections" :key="section.key">
          <div v-if="at > 0" class="separator" role="separator"></div>
          <div role="group" :aria-labelledby="`${menuId}-${section.key}`" :data-group="section.key">
            <strong :id="`${menuId}-${section.key}`">{{ section.label }}</strong>
            <SessionFilterItem
              v-for="item in section.items"
              :key="item.key"
              :role="item.role"
              :word="item.word"
              :checked="item.checked"
              :count="item.count"
              @click="item.pick()"
            />
          </div>
        </template>
        <template v-if="filters.active">
          <div class="separator" role="separator"></div>
          <SessionFilterItem role="menuitem" :word="words.clear" data-action="clear" @click="clearAll" />
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.session-filter-menu {
  display: inline-flex;
}

.icon-button {
  border-radius: var(--radius-m);
  anchor-name: --session-filter-menu;
}

.icon-button:focus-visible {
  outline-offset: -2px;
}

.icon-button[aria-expanded='true'] {
  color: var(--text);
  background: var(--hover);
}

/* Gesetzt: das Symbol in Akzentfarbe; das Wort steht im Namen und im Chip darunter. */
.icon-button.filter-on {
  color: var(--accent);
}

/* Wie `TicketStatusMenu.vue`: am Knopf, rechtsbündig, ohne Unterstützung `placeWithoutAnchor`. */
.menu {
  position: fixed;
  position-anchor: --session-filter-menu;
  -webkit-app-region: no-drag;
  top: calc(anchor(bottom) + 4px);
  right: anchor(right);
  position-try-fallbacks: flip-inline;
  z-index: 60;
}

.menu-items {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
}

strong {
  display: block;
  padding: 4px 9px 6px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 400;
  line-height: 1.45;
}

.separator {
  flex: none;
  margin: 4px 0;
  border-top: 1px solid var(--line);
}
</style>

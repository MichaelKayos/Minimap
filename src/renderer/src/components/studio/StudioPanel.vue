<script setup lang="ts">
/**
 * Der Bereich „Studio“ der Seitenleiste (design-studio/08, Q7, Q8, Q17, wie im
 * Clickdummy): erst die Einstiege der Reiter, dann Prototypen, darunter
 * „Nicht eingerichtet“ mit den Clickdummies ohne Prototyp. Über den Prototypen
 * der Abschnitt „Designsysteme“ (design-systems/05). Fehlerhafte Dateien
 * stehen mit ihrem Grund am Ende; sie halten die anderen nicht auf.
 * Ein Klick wählt (`studio.open`), ein Clickdummy wird dabei erst zum Prototyp.
 * Das Plus steht in der Kopfzeile des Bereichs (app-rahmen/66) und öffnet hier sein Menü.
 *
 * Über den Prototypen stehen die Einstiege der Reiter aus `design-studio.tabs` (erweiterungen/36), etwa Interview,
 * Ideen und Recherche der Assistenten (erweiterungen/31); das Studio hat keine eigenen. Ist ein Reiter mit `panel`
 * offen, nimmt er den Bereich ein; meldet er `back`, schließt er, und der Fokus geht an seinen Einstieg
 * (`data-studio-tab-entry`).
 */
import { computed, nextTick, useId, useTemplateRef, watch } from 'vue'
import { menuEntries } from '../../../../shared/commands'
import { studioAddCommands, studioMenuCommands } from '../../../../shared/studio/menu-commands'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useAnchoredMenu } from '../../composables/use-row-menu'
import { toMenuItems, type MenuItem } from '../../menus/menu-items'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { useSessionsStore } from '../../stores/sessions'
import { openWith, partComponent, useStudioTabs, type StudioTab } from '../../composables/use-studio-tabs'
import StudioOtherFiles from './StudioOtherFiles.vue'
import { useStudioDesignSystemApplyStore } from '../../stores/studio-design-system-apply'
import { useStudioDesignSystemsStore } from '../../stores/studio-design-systems'
import { useStudioStore } from '../../stores/studio'
import { prototypeRows } from '../../studio/studio-rows'
import ContextMenu from '../ui/ContextMenu.vue'
import StudioDesignSystems from './StudioDesignSystems.vue'
import StudioPrototypeRow from './StudioPrototypeRow.vue'

const t = useMessages()
const studio = useStudioStore()
const designSystems = useStudioDesignSystemsStore()
const designSystemApply = useStudioDesignSystemApplyStore()
const home = useTemplateRef('home')
const tabs = useStudioTabs()
const panel = computed(() => openWith(tabs.value, 'panel'))
const panelView = computed(() => panel.value?.panel && partComponent(panel.value.panel))
const entries = computed(() => tabs.value.filter((tab) => tab.entry !== undefined))

function leave(tab: StudioTab | undefined): void {
  if (!tab) return
  tab.close()
  void nextTick(() => home.value?.querySelector<HTMLElement>(`[data-studio-tab-entry="${tab.id}"]`)?.focus())
}
const sessions = useSessionsStore()
const slots = usePluginSlotsStore()
const list = useTemplateRef('list')

const rows = computed(() => prototypeRows(studio.prototypes, sessions.sessions ?? [], designSystems.snapshot))
const empty = computed(() => !rows.value.length && !studio.snapshot.unset.length)

const { menu, menuRow, showMenu, showMenuBelow, closeMenu } = useAnchoredMenu(() => rows.value)

/** Das Menü des Plus in der Kopfzeile, unter dem Knopf. */
function showAddMenu(button: HTMLElement): void {
  showMenuBelow(null, button)
}

/** Offen und Id des Menüs am Plus, für `aria-expanded` und `aria-controls` in der Kopfzeile. */
const addMenuId = useId()
const addMenu = computed(() => ({ open: menu.value?.target === null, id: addMenuId }))

const menuLabel = computed(() =>
  menuRow.value ? t.value.studio.menu.label(menuRow.value.name) : t.value.studio.menu.plusLabel
)
const menuItems = computed<MenuItem[]>(() => {
  if (menu.value?.target === null) {
    return toMenuItems(menuEntries(studioAddCommands, t.value, undefined, api.host.id), {
      'studio-add-dev-url': () => studio.showDevUrl(),
      'studio-create': () => void studio.createWithSession()
    })
  }
  const row = menuRow.value
  if (!row) return []
  const { id } = row
  return toMenuItems(
    menuEntries(
      studioMenuCommands,
      t.value,
      { editable: !row.readOnly, hasSession: row.hasSession, offer: !!slots.studioOffer && row.fileSource },
      api.host.id
    ),
    {
      'studio-open': () => studio.open(id),
      'studio-assign': () => studio.showAssign(id),
      'studio-new-session': () => studio.newSessionFor(id),
      'studio-offer': () => slots.studioOffer?.offer(id),
      'studio-choose-design-system': () => (designSystemApply.choosing = id),
      'studio-remove': () => void studio.remove(id)
    }
  )
})

/** Der Fokus in die Liste, etwa beim Wechsel auf den Reiter. */
function focusList(): void {
  const target =
    list.value?.querySelector<HTMLElement>('[data-studio-prototype][aria-current="true"]') ??
    list.value?.querySelector<HTMLElement>('[data-studio-prototype], [data-studio-unset]')
  target?.focus()
}

/** Was die Pfeiltasten erreichen: Designsysteme und ihre DESIGN.md, Prototypen und nicht eingerichtete Clickdummies. */
const NAVIGABLE =
  '[data-studio-design-system], [data-studio-design-unset], [data-studio-prototype], [data-studio-unset]'

/** Pfeiltasten wandern durch alle Einträge der Liste, in ihrer Folge. */
function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  const items = [...(list.value?.querySelectorAll<HTMLElement>(NAVIGABLE) ?? [])]
  const at = items.indexOf(document.activeElement as HTMLElement)
  if (at < 0) return
  event.preventDefault()
  items[Math.min(items.length - 1, Math.max(0, at + (event.key === 'ArrowDown' ? 1 : -1)))]?.focus()
}

// „Prototyp öffnen“ auf der leeren Studio-Seite (design-studio/16): erst aufklappen, dann der Fokus.
watch(
  () => studio.listRequests,
  () => void nextTick(focusList)
)

defineExpose({ focusList, showAddMenu, addMenu })
</script>

<template>
  <component :is="panelView" v-if="panelView" :key="panel?.key" class="studio-panel" @back="leave(panel)" />
  <div v-else ref="home" class="studio-panel">
    <component :is="tab.entry" v-for="tab in entries" :key="tab.key" />
    <div ref="list" class="scroller" @keydown="onKeydown">
      <StudioDesignSystems />
      <h3 class="heading">{{ t.studio.heading }}</h3>
      <div v-for="[key, job] in studio.repairs" :key="key" class="problem" role="status">
        <p>{{ t.studio.start.pending }} {{ job.session }}</p>
        <button
          type="button"
          class="button"
          :disabled="studio.linking.has(key)"
          data-retry-assignment
          @click="studio.retryLink(key)"
        >
          {{ t.studio.start.retry }}
        </button>
      </div>
      <p v-if="empty" class="empty">{{ t.studio.empty }}</p>
      <ul v-if="rows.length" class="side-items" :aria-label="t.studio.heading">
        <StudioPrototypeRow
          v-for="row in rows"
          :key="row.id"
          :row="row"
          :current="studio.selected === row.id"
          @open="studio.open(row.id)"
          @menu="(x, y, opener) => showMenu(row.id, x, y, opener)"
        />
      </ul>
      <StudioOtherFiles />
    </div>
  </div>
  <ContextMenu
    v-if="menu"
    :id="menu.target === null ? addMenuId : undefined"
    :key="menu.id"
    :items="menuItems"
    :x="menu.x"
    :y="menu.y"
    :label="menuLabel"
    @close="closeMenu"
  />
</template>

<style scoped>
.studio-panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.heading {
  padding: 0 12px 6px 16px;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.scroller {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.empty {
  margin: 0;
  padding: 24px;
  color: var(--muted);
  text-align: center;
}

.problem {
  display: grid;
  gap: 1px;
  min-width: 0;
  padding: 6px 8px;
  border-radius: var(--radius-s);
}
</style>

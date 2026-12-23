<script setup lang="ts">
/**
 * Der Abschnitt „Designsysteme“ in der Seitenleiste des Studios über den
 * Prototypen (design-systems/05, D13, D14, D31, D36, wie im Clickdummy):
 * einklappbar, je Ordner gemerkt; je Designsystem zwei Zeilen. Ab sieben
 * Einträgen nur Standard, offenes und auffälliges, dazu „Alle anzeigen (n)“.
 * Darunter die `DESIGN.md` des Projekts als „Nicht eingerichtet“. Anlegen,
 * Einrichten, Duplizieren und Löschen bitten den Store um ihren Dialog.
 * `overview`: derselbe Abschnitt in der Studio-Übersicht ohne offenen Tab
 * (D14, D39), mit schlichter Überschrift und immer aufgeklappt; das Zuklappen
 * gehört der Seitenleiste.
 */
import { computed, ref } from 'vue'
import { menuEntries } from '../../../../shared/commands'
import { designSystemAddCommands, designSystemMenuCommands } from '../../../../shared/studio/menu-commands'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useAnchoredMenu } from '../../composables/use-row-menu'
import { toMenuItems, type MenuItem } from '../../menus/menu-items'
import { useSessionsStore } from '../../stores/sessions'
import { useStudioStore } from '../../stores/studio'
import { useStudioDesignSystemsStore } from '../../stores/studio-design-systems'
import {
  designSystemRows,
  FEW_DESIGN_SYSTEMS,
  visibleDesignSystems,
  type DesignSystemRow
} from '../../studio/design-system-rows'
import ContextMenu from '../ui/ContextMenu.vue'
import StudioDesignSystemRow from './StudioDesignSystemRow.vue'
import StudioDesignSystemUnset from './StudioDesignSystemUnset.vue'
import StudioDesignSystemsHeading from './StudioDesignSystemsHeading.vue'

const props = withDefaults(defineProps<{ overview?: boolean }>(), { overview: false })
const t = useMessages()
const studio = useStudioStore()
const store = useStudioDesignSystemsStore()
const sessions = useSessionsStore()
const showAll = ref(false)

const rows = computed(() => designSystemRows(store.snapshot, studio.prototypes, sessions.sessions ?? []))
const visible = computed(() => visibleDesignSystems(rows.value, { open: studio.selected, showAll: showAll.value }))
/** Der Knopf steht, solange etwas fehlt oder „Alle anzeigen“ gilt und es genug Einträge dafür gibt. */
const toggleAll = computed(() => visible.value.hidden > 0 || (showAll.value && rows.value.length >= FEW_DESIGN_SYSTEMS))
const toggleAllLabel = computed(() =>
  showAll.value ? t.value.studio.designSystems.showLess : t.value.studio.designSystems.showAll(rows.value.length)
)
/** Zugeklappt nur in der Seitenleiste; die Übersicht zeigt den Abschnitt immer. */
const collapsed = computed(() => !props.overview && store.collapsed)
/** Zugeklappt steht die Zahl der Designsysteme neben der Überschrift, ohne welche keine. */
const collapsedCount = computed(() => (collapsed.value ? rows.value.length : 0))

const { menu, menuRow, showMenu, showMenuBelow, closeMenu } = useAnchoredMenu(() => rows.value)

function showAddMenu(event: MouseEvent): void {
  showMenuBelow(null, event.currentTarget as HTMLElement)
}

function open(row: DesignSystemRow): void {
  if (row.recordId) studio.open(row.recordId)
}

const menuLabel = computed(() =>
  menuRow.value ? t.value.studio.designSystems.menuLabel(menuRow.value.name) : t.value.studio.designSystems.add
)
const menuItems = computed<MenuItem[]>(() => {
  if (menu.value?.target === null) {
    const state = { hasSystems: rows.value.length > 0 }
    return toMenuItems(menuEntries(designSystemAddCommands, t.value, state, api.host.id), {
      'design-system-describe': () => store.requestAdd('describe'),
      'design-system-derive': () => store.requestAdd('derive'),
      'design-system-import': () => store.requestAdd('import'),
      'design-system-duplicate-default': () => {
        const from = rows.value[0]
        if (from) store.requestDuplicate(from.id)
      }
    })
  }
  const row = menuRow.value
  if (!row) return []
  const state = { isDefault: row.isDefault, canOpen: !!row.recordId }
  return toMenuItems(menuEntries(designSystemMenuCommands, t.value, state, api.host.id), {
    'design-system-open': () => open(row),
    'design-system-default': () => void store.makeDefault(row.id),
    'design-system-duplicate': () => store.requestDuplicate(row.id),
    'design-system-delete': () => store.requestDelete(row.id)
  })
})
</script>

<template>
  <StudioDesignSystemsHeading
    :overview="props.overview"
    :count="collapsedCount"
    :add-open="menu?.target === null"
    @add="showAddMenu"
  />
  <template v-if="!collapsed">
    <div v-if="!rows.length" class="empty">
      <button type="button" class="button" data-design-systems-empty @click="showAddMenu">
        {{ t.studio.designSystems.add }}
      </button>
    </div>
    <ul v-else class="side-items" :aria-label="t.studio.designSystems.heading">
      <StudioDesignSystemRow
        v-for="row in visible.rows"
        :key="row.id"
        :row="row"
        :current="!!row.recordId && studio.selected === row.recordId"
        @open="open(row)"
        @menu="(x, y, opener) => showMenu(row.id, x, y, opener)"
      />
    </ul>
    <button
      v-if="toggleAll"
      type="button"
      class="button quiet show-all"
      data-design-systems-all
      @click="showAll = !showAll"
    >
      {{ toggleAllLabel }}
    </button>
    <StudioDesignSystemUnset />
  </template>
  <ContextMenu
    v-if="menu"
    :key="menu.id"
    :items="menuItems"
    :x="menu.x"
    :y="menu.y"
    :label="menuLabel"
    @close="closeMenu"
  />
</template>

<style scoped>
.empty {
  display: grid;
  justify-items: start;
  padding: 4px 16px 12px;
}

.show-all {
  margin: -8px 16px 8px;
  padding-inline: 4px;
  color: var(--muted);
}
</style>

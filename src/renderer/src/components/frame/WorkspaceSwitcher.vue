<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { api } from '../../app/api'
import { useDomEvent } from '../../composables/use-dom-event'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useKeys } from '../../composables/use-keys'
import { useOverlay } from '../../composables/use-overlay'
import { useWorkspacePickerActions } from '../../composables/use-workspace-picker-actions'
import { useWorkspacePickerPosition } from '../../composables/use-workspace-picker-position'
import { useWorkspaceRowMenu } from '../../composables/use-workspace-row-menu'
import { toStored, workspaceGeometry } from '../../frame/layout-memory'
import { pickerGroups, type WorkspacePickerEntry } from '../../frame/workspace-switcher'
import { switcherKeydown } from '../../frame/workspace-switcher-keys'
import { useViewStore } from '../../stores/view'
import { useViewTabsStore } from '../../stores/view-tabs'
import { useWorkspaceLibraryStore } from '../../stores/workspace-library'
import { useWorkspaceSwitcherStore, workspaceSwitcherId } from '../../stores/workspace-switcher'
import AppIcon from '../ui/AppIcon.vue'
import ContextMenu from '../ui/ContextMenu.vue'
import WorkspaceApplyDialog from './WorkspaceApplyDialog.vue'
import WorkspaceNameDialog from './WorkspaceNameDialog.vue'
import WorkspacePickerResults from './WorkspacePickerResults.vue'

defineProps<{ folderName: string }>()
const emit = defineEmits<{ opened: [] }>()

const t = useMessages()
const w = computed(() => t.value.workspace)
const main = useViewStore()
const mainTabs = useViewTabsStore()
const library = useWorkspaceLibraryStore()
const ui = useWorkspaceSwitcherStore()
const { name, apply, applyLayout, error, cancel, select, choosePreset, openPreset, askName, submit, remove } =
  useWorkspacePickerActions(() => emit('opened'))

const search = useTemplateRef('search')
const panel = computed(() => search.value?.closest<HTMLElement>('.workspace-picker') ?? null)
const query = ref('')
const tabKey = ref<string>()
const overlay = useOverlay('picker', () => ui.open)
useWorkspacePickerPosition(panel)
useKeys({ 'workspace-switcher': () => ui.close(true) }, { owner: overlay, capture: true })

const groups = computed(() =>
  pickerGroups({
    titles: w.value,
    open: new Set(mainTabs.tabList.flatMap(({ workspaceId }) => workspaceId ?? [])),
    draft: library.draft,
    views: library.views,
    presets: library.presets,
    query: query.value,
    locale: currentLocale()
  })
)
const rows = computed(() => groups.value.flatMap(({ rows }, group) => rows.map((row) => ({ ...row, group }))))
const roving = computed(() => rows.value.find(({ key }) => key === tabKey.value)?.key ?? rows.value[0]?.key)
const disabled = computed(() => !library.ready || library.pending)
const cannotSave = computed(() => disabled.value || !main.arrangement)
const alert = computed(() => error.value || (library.loadFailure ? w.value.errors[library.loadFailure] : ''))

const rowButtons = () => [...(panel.value?.querySelectorAll<HTMLButtonElement>('.workspace-row-choice') ?? [])]

function choose(row: WorkspacePickerEntry): void {
  if (library.pending || !library.ready) return
  if (row.preset) void choosePreset(row.preset)
  else void select(row.id)
}

const { menu, menuItems, showMenu, closeMenu } = useWorkspaceRowMenu({
  host: api.host.id,
  blocked: () => library.pending || !library.ready,
  open: () => ui.open,
  presetLayout: (id) => library.presets.find((entry) => entry.id === id)?.layout,
  askName,
  remove
})

const onKeydown = switcherKeydown(
  { buttons: rowButtons, rows: () => rows.value },
  {
    close: () => ui.close(true),
    showMenu: (row, button) => showMenu(row, button),
    focusSearch: () => search.value?.focus(),
    choose
  }
)

watch(
  () => ui.open,
  (open) => {
    if (!open) return
    void nextTick(() => {
      if (!ui.open) return
      search.value?.focus({ preventScroll: true })
    })
  },
  { flush: 'post', immediate: true }
)

function outside(event: PointerEvent): void {
  const target = event.target as Node
  if (ui.open && !panel.value?.contains(target) && !ui.anchor?.origin?.contains(target)) ui.close()
}

function askFromWorkspace(purpose: 'preset' | 'view'): void {
  const layout = main.arrangement
  if (layout) askName(purpose, undefined, purpose === 'view' ? toStored(layout, true) : workspaceGeometry(layout))
}

useDomEvent('window', 'pointerdown', outside, { capture: true })
watch(
  () => ui.open,
  (open) => {
    if (open) void library.refreshPresets()
    else closeMenu(false)
  },
  { immediate: true }
)
watch(query, () => {
  tabKey.value = undefined
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="ui.open"
      :id="workspaceSwitcherId"
      class="picker-popover workspace-picker"
      role="dialog"
      :aria-label="w.title"
      @keydown="onKeydown"
    >
      <div class="workspace-picker-search">
        <input
          ref="search"
          v-model="query"
          type="search"
          autocomplete="off"
          :aria-label="w.search"
          :placeholder="w.search"
          aria-controls="workspace-results"
        />
      </div>
      <WorkspacePickerResults
        :groups="groups"
        :alert="alert"
        :ready="library.ready"
        :disabled="disabled"
        :active-id="library.activeId"
        :menu-id="menu?.entry.id"
        :roving="roving"
        @choose="choose"
        @focus="(row) => (tabKey = row.key)"
        @menu="showMenu"
      />
      <footer class="workspace-picker-actions">
        <button type="button" class="workspace-picker-action" :disabled="disabled" @click="askName('new')">
          <AppIcon name="plus" />{{ w.newPreset }}
        </button>
        <button
          type="button"
          class="workspace-picker-action"
          :disabled="cannotSave"
          @click="askFromWorkspace('preset')"
        >
          <AppIcon name="panel" />{{ w.savePreset }}
        </button>
        <button type="button" class="workspace-picker-action" :disabled="cannotSave" @click="askFromWorkspace('view')">
          <AppIcon name="save" />{{ w.saveView }}
        </button>
      </footer>
      <ContextMenu
        v-if="menu"
        :items="menuItems"
        :x="menu.x"
        :y="menu.y"
        :label="w.actions(menu.entry.name)"
        @close="closeMenu"
      />
    </div>
    <WorkspaceNameDialog
      v-if="name"
      :request="name"
      :source-name="library.activeName ?? t.tabs.workspace(mainTabs.arrangementTab?.number ?? 1)"
      :folder-name="folderName"
      :busy="library.pending"
      :error="error"
      @close="cancel"
      @save="submit"
    />
    <WorkspaceApplyDialog
      v-if="apply && applyLayout"
      :name="apply.preset.name"
      :layout="applyLayout"
      :used="apply.usage.used"
      :capacity="apply.usage.capacity"
      @close="cancel"
      @apply="(mode) => apply && openPreset(apply.preset.id, mode)"
    />
  </Teleport>
</template>

<style scoped src="./workspace-switcher.css"></style>

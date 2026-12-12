<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { menuEntries, workspaceMenuCommands } from '../../../../shared/commands'
import { api } from '../../app/api'
import { useDomEvent } from '../../composables/use-dom-event'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useKeys } from '../../composables/use-keys'
import { useOverlay } from '../../composables/use-overlay'
import { useWorkspacePickerActions } from '../../composables/use-workspace-picker-actions'
import { useWorkspacePickerPosition } from '../../composables/use-workspace-picker-position'
import { toStored, workspaceGeometry } from '../../frame/layout-memory'
import {
  layoutPreview,
  switcherKey,
  type WorkspacePickerEntry,
  type WorkspacePickerGroup
} from '../../frame/workspace-switcher'
import { toMenuItems } from '../../menus/menu-items'
import { useLayoutMemoryStore } from '../../stores/layout-memory'
import { useViewStore } from '../../stores/view'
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
const memory = useLayoutMemoryStore()
const library = useWorkspaceLibraryStore()
const ui = useWorkspaceSwitcherStore()
const {
  name,
  apply,
  applyLayout,
  error,
  cancel,
  returnToPicker,
  select,
  choosePreset,
  openPreset,
  askName,
  submit,
  remove
} = useWorkspacePickerActions(() => emit('opened'))

const search = useTemplateRef('search')
const panel = computed(() => search.value?.closest<HTMLElement>('.workspace-picker') ?? null)
const query = ref('')
const tabKey = ref<string>()
const focusPresets = ref(false)
const overlay = useOverlay('picker', () => ui.open)
useWorkspacePickerPosition(panel)
useKeys({ 'workspace-switcher': () => ui.close(true) }, { owner: overlay, capture: true })

const groups = computed<WorkspacePickerGroup[]>(() => {
  const cached = memory.remembered ? layoutPreview(memory.remembered) : undefined
  const working: WorkspacePickerEntry = {
    key: 'current',
    id: null,
    name: w.value.current,
    layout: library.activeId ? cached : main.arrangement
  }
  const draft: WorkspacePickerEntry[] = library.draft
    ? [{ ...library.draft, key: library.draft.id, layout: layoutPreview(library.draft.layout) }]
    : []
  const views: WorkspacePickerEntry[] = library.views.map((entry) => ({
    ...entry,
    key: entry.id,
    manage: 'view',
    layout: layoutPreview(entry.layout)
  }))
  const presets: WorkspacePickerEntry[] = library.presets.map((entry) => ({
    ...entry,
    key: entry.id,
    manage: 'preset',
    preset: entry,
    layout: layoutPreview(entry.layout)
  }))
  const phrase = query.value.trim().toLocaleLowerCase(currentLocale())
  const base = [
    { key: 'currentGroup', rows: [working] },
    { key: 'drafts', rows: draft },
    { key: 'views', rows: views },
    { key: 'presets', rows: presets }
  ] as const
  return base
    .map(({ key, rows }) => ({
      title: w.value[key],
      key,
      rows: rows.filter((row) => row.name.toLocaleLowerCase(currentLocale()).includes(phrase))
    }))
    .filter(({ rows }) => rows.length)
})
const rows = computed(() => groups.value.flatMap(({ rows }, group) => rows.map((row) => ({ ...row, group }))))
const roving = computed(() => rows.value.find(({ key }) => key === tabKey.value)?.key ?? rows.value[0]?.key)
const disabled = computed(() => !library.ready || library.pending)
const cannotSave = computed(() => disabled.value || !main.arrangement)
const alert = computed(() => error.value || (library.loadFailure ? w.value.errors[library.loadFailure] : ''))

const rowButtons = () => [...(panel.value?.querySelectorAll<HTMLButtonElement>('.workspace-row-choice') ?? [])]
function focusRow(index: number): void {
  rowButtons()[index]?.focus()
}

function choose(row: WorkspacePickerEntry): void {
  if (library.pending || !library.ready) return
  if (row.preset) void choosePreset(row.preset)
  else void select(row.id)
}

interface Menu {
  entry: { id: string; name: string; kind: 'preset' | 'view' }
  opener: HTMLElement
  x: number
  y: number
}

const menu = shallowRef<Menu>()
function showMenu(row: WorkspacePickerEntry, opener: HTMLElement): void {
  if (!row.id || !row.manage || library.pending || !library.ready) return
  const box = opener.getBoundingClientRect()
  menu.value = {
    entry: { id: row.id, name: row.name, kind: row.manage },
    opener,
    x: box.left,
    y: box.bottom
  }
}

function closeMenu(focus: boolean): void {
  const opener = menu.value?.opener
  menu.value = undefined
  if (focus)
    void nextTick(() => {
      if (ui.open) opener?.focus()
    })
}

const menuItems = computed(() => {
  const entry = menu.value?.entry
  if (!entry) return []
  return toMenuItems(menuEntries(workspaceMenuCommands, t.value, entry.kind, api.host.id), {
    'workspace-edit': () => askName('edit', entry, library.presets.find(({ id }) => id === entry.id)?.layout),
    'workspace-rename': () => askName('rename', entry),
    'workspace-duplicate': () => askName('duplicate', entry),
    'workspace-remove': () => void remove(entry)
  })
})

function rowAction(event: KeyboardEvent, index: number): boolean {
  if (index < 0 || (event.key !== 'ContextMenu' && !(event.key === 'F10' && event.shiftKey))) return false
  const button = rowButtons()[index]
  const row = rows.value[index]
  if (!button || !row?.manage) return false
  showMenu(row, button)
  return true
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    ui.close(true)
    return
  }
  const index = rowButtons().indexOf(event.target as HTMLButtonElement)
  if (index < 0 && !(event.target instanceof HTMLInputElement)) return
  if (rowAction(event, index)) {
    event.preventDefault()
    return
  }
  const action = switcherKey(
    event,
    index,
    rows.value.map(({ group }) => group)
  )
  if (action === undefined) return
  event.preventDefault()
  if (action === 'search') search.value?.focus()
  else if (action === 'choose') choose(rows.value[0]!)
  else focusRow(action)
}

function openOther(): void {
  query.value = ''
  focusPresets.value = true
  returnToPicker()
}

watch(
  () => ui.open,
  (open) => {
    if (!open) return
    void nextTick(() => {
      if (!ui.open) return
      const at = focusPresets.value ? rows.value.findIndex(({ preset }) => preset) : -1
      focusPresets.value = false
      if (at === -1) search.value?.focus({ preventScroll: true })
      else focusRow(at)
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
      class="workspace-picker"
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
      :source-name="library.activeName ?? w.current"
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
      :fits="apply.usage.fits"
      @close="cancel"
      @other="openOther"
      @apply="(mode) => apply && openPreset(apply.preset.id, mode)"
    />
  </Teleport>
</template>

<style scoped src="./workspace-switcher.css"></style>

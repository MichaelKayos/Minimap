<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { menuEntries, workspaceMenuCommands } from '../../../../shared/commands'
import type { LayoutPreset } from '../../../../shared/contract/workspace-library'
import { api } from '../../app/api'
import { useDomEvent } from '../../composables/use-dom-event'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useKeys } from '../../composables/use-keys'
import { useOverlay } from '../../composables/use-overlay'
import { useWorkspacePickerActions } from '../../composables/use-workspace-picker-actions'
import { useWorkspacePickerPosition } from '../../composables/use-workspace-picker-position'
import type { Layout } from '../../frame/layout'
import { toStored, workspaceGeometry } from '../../frame/layout-memory'
import { layoutPreview, previewCounts, switcherKey } from '../../frame/workspace-switcher'
import { toMenuItems } from '../../menus/menu-items'
import { useLayoutMemoryStore } from '../../stores/layout-memory'
import { useViewStore } from '../../stores/view'
import { useWorkspaceLibraryStore } from '../../stores/workspace-library'
import { useWorkspaceSwitcherStore, workspaceSwitcherId } from '../../stores/workspace-switcher'
import AppIcon from '../ui/AppIcon.vue'
import ContextMenu from '../ui/ContextMenu.vue'
import WorkspaceApplyDialog from './WorkspaceApplyDialog.vue'
import WorkspaceMiniature from './WorkspaceMiniature.vue'
import WorkspaceNameDialog from './WorkspaceNameDialog.vue'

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

interface Row {
  key: string
  id: string | null
  name: string
  layout?: Layout | undefined
  preset?: LayoutPreset | undefined
  manage?: 'view' | 'preset' | undefined
}

const groups = computed(() => {
  const cached = memory.remembered ? layoutPreview(memory.remembered) : undefined
  const working: Row = {
    key: 'current',
    id: null,
    name: w.value.current,
    layout: library.activeId ? cached : main.arrangement
  }
  const draft: Row[] = library.draft
    ? [{ ...library.draft, key: library.draft.id, layout: layoutPreview(library.draft.layout) }]
    : []
  const views: Row[] = library.views.map((entry) => ({
    ...entry,
    key: entry.id,
    manage: 'view',
    layout: layoutPreview(entry.layout)
  }))
  const presets: Row[] = library.presets.map((entry) => ({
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
const active = (row: Row): boolean => !row.preset && row.id === library.activeId

function summary(row: Row): string {
  const { used, total } = previewCounts(row.layout)
  if (row.preset) return w.value.count(total)
  const count = w.value.occupied(used, total)
  return row.layout?.fixed ? w.value.fixedName(count) : count
}

const rowButtons = () => [...(panel.value?.querySelectorAll<HTMLButtonElement>('.workspace-row-choice') ?? [])]
function focusRow(index: number): void {
  rowButtons()[index]?.focus()
}

function choose(row: Row): void {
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
function showMenu(row: Row, opener: HTMLElement): void {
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
      <span class="visually-hidden" role="status">{{ rows.length ? w.results(rows.length) : w.noResults }}</span>
      <div id="workspace-results" class="workspace-picker-results">
        <p v-if="error" class="workspace-picker-error" role="alert">{{ error }}</p>
        <p v-if="library.loadFailure && !error" class="workspace-picker-error" role="alert">
          {{ w.errors[library.loadFailure] }}
        </p>
        <p v-if="!library.ready" class="workspace-picker-feedback" role="status">{{ w.loading }}</p>
        <p v-else-if="!rows.length" class="workspace-picker-feedback">{{ w.noResults }}</p>
        <section v-for="group in groups" :key="group.key" :aria-labelledby="`workspace-${group.key}`">
          <h2 :id="`workspace-${group.key}`">{{ group.title }}</h2>
          <div
            v-for="row in group.rows"
            :key="row.key"
            class="workspace-row"
            :class="{ 'workspace-current': active(row) }"
          >
            <button
              type="button"
              class="workspace-row-choice"
              :tabindex="row.key === roving ? 0 : -1"
              :aria-current="active(row) ? 'true' : undefined"
              :aria-keyshortcuts="row.manage ? 'Shift+F10' : undefined"
              :disabled="!library.ready || library.pending"
              @focus="tabKey = row.key"
              @click="choose(row)"
            >
              <WorkspaceMiniature v-if="row.layout" :layout="row.layout" :contents="!row.preset" />
              <AppIcon v-else name="panel" class="workspace-blank-miniature" />
              <span class="workspace-row-label"
                ><strong :title="row.name">{{ row.name }}</strong
                ><small v-if="row.layout">{{ summary(row) }}</small></span
              >
              <AppIcon v-if="active(row)" name="check" class="workspace-row-current" />
            </button>
            <button
              v-if="row.manage"
              type="button"
              class="workspace-row-more"
              tabindex="-1"
              aria-haspopup="menu"
              :aria-label="w.actions(row.name)"
              :aria-expanded="menu?.entry.id === row.id"
              :disabled="!library.ready || library.pending"
              :title="w.actions(row.name)"
              @click="showMenu(row, $event.currentTarget as HTMLElement)"
            >
              <AppIcon name="more" />
            </button>
          </div>
        </section>
      </div>
      <footer class="workspace-picker-actions">
        <button type="button" :disabled="!library.ready || library.pending" @click="askName('new')">
          <AppIcon name="plus" />{{ w.newPreset }}
        </button>
        <button
          type="button"
          :disabled="!library.ready || library.pending || !main.arrangement"
          @click="askFromWorkspace('preset')"
        >
          <AppIcon name="panel" />{{ w.savePreset }}
        </button>
        <button
          type="button"
          :disabled="!library.ready || library.pending || !main.arrangement"
          @click="askFromWorkspace('view')"
        >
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

<script setup lang="ts">
/**
 * Der Branch-Knopf im Kopf der Git-Leiste und sein Menü (git-integration/11,
 * I12, I17–I19): oben „Remote-Branches“ mit Zahl und „Neuer Branch …“, darunter
 * die lokalen Branches mit Mülleimer links, ✓ am aktuellen, ↑↓ zum Upstream,
 * Zeit und Worktree-Sperre.
 *
 * Das Menü hängt am Knopf (CSS-Anker, ohne Unterstützung `placeWithoutAnchor`)
 * und liegt `fixed`, damit der Fensterrand es nicht abschneidet: Die Leiste
 * steht ganz rechts und ist oft schmaler als das Menü.
 */
import { computed, nextTick, ref, useId } from 'vue'
import type { LocalBranch } from '../../../../shared/git/branches'
import { useMessages } from '../../composables/use-i18n'
import { usePopupMenu } from '../../composables/use-popup-menu'
import { branchSyncText, localDeleteBlock, sortLocalBranches } from '../../git-bar/branch-rules'
import { useGitActionsStore } from '../../stores/git-actions'
import { useGitBranchesStore } from '../../stores/git-branches'
import { placeWithoutAnchor } from '../../terminal/anchor-placement'
import { formatWhen } from '../../util/format'
import AppIcon from '../ui/AppIcon.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'

const props = defineProps<{ label: string | undefined }>()

const t = useMessages()
const branches = useGitBranchesStore()
const actions = useGitActionsStore()
const menuId = useId()
const anchor = `--branch-menu-${menuId.replace(/[^a-zA-Z0-9_-]/g, '')}`

const root = ref<HTMLElement>()
const toggle = ref<HTMLButtonElement>()
const menu = ref<HTMLElement>()
const menuItems = ref<HTMLButtonElement[]>([])

const { open, hide, onToggleKey, onMenuKey } = usePopupMenu(root, toggle, {
  items: () => menuItems.value,
  show: () => void openMenu(true)
})

const info = computed(() => (branches.read.kind === 'read' ? branches.read.info : undefined))
const localList = computed(() => (info.value ? sortLocalBranches(info.value.local) : []))
const remoteCount = computed(() => info.value?.remote.length ?? 0)
const busy = computed(() => !!actions.running)
const buttonText = computed(() => props.label ?? t.value.gitBar.label)
const buttonAriaLabel = computed(() =>
  props.label ? `${props.label} – ${t.value.gitBranches.menuButton}` : t.value.gitBranches.menuButton
)
const statusMessage = computed(() => {
  if (branches.read.kind === 'failed') return t.value.gitBar.reasons[branches.read.reason]
  if (branches.read.kind === 'read' && localList.value.length === 0) return t.value.gitBranches.noLocal
  return undefined
})
const branchRows = computed(() =>
  localList.value.map((branch) => {
    const deleteBlock = localDeleteBlock(branch)
    const deleteLabel = t.value.gitBranches.deleteBranchLabel(branch.name)
    return {
      branch,
      mark: branch.current ? '✓' : '',
      hint: branchHint(branch),
      blocked: branch.worktree !== null,
      itemDisabled: busy.value || branch.worktree !== null,
      deleteDisabled: busy.value || !!deleteBlock,
      deleteLabel,
      deleteTitle: deleteBlock ?? deleteLabel
    }
  })
)

async function openMenu(focusFirst: boolean): Promise<void> {
  open.value = true
  void branches.load()
  await nextTick()
  placeWithoutAnchor(menu.value, toggle.value, { align: 'start' })
  if (focusFirst) menuItems.value[0]?.focus()
}

function toggleMenu(): void {
  if (open.value) hide(true)
  else void openMenu(false)
}

function openRemote(): void {
  hide(false)
  branches.openRemoteBranches()
}

function openNew(): void {
  hide(false)
  branches.openNewBranch()
}

function selectBranch(branch: LocalBranch): void {
  if (branch.current || branch.worktree !== null || busy.value) return
  hide(true)
  void branches.switchBranch(branch.name)
}

function deleteLocal(branch: LocalBranch): void {
  if (localDeleteBlock(branch) || busy.value) return
  hide(true)
  void branches.deleteBranch(branch)
}

function branchHint(branch: LocalBranch): string {
  if (branch.worktree !== null) return t.value.gitBranches.inWorktree(branch.worktree)
  const sync = branchSyncText(branch)
  if (branch.current) return sync
  const when = formatWhen(branch.time)
  return sync ? `${sync} · ${when}` : when
}
</script>

<template>
  <div ref="root" class="branch-menu-root">
    <button
      ref="toggle"
      type="button"
      class="branch-button"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="menuId"
      :aria-label="buttonAriaLabel"
      :title="label"
      :style="`anchor-name: ${anchor}`"
      @click="toggleMenu"
      @keydown="onToggleKey"
    >
      <span class="branch-name truncate">{{ buttonText }}</span>
      <AppIcon name="down" class="chevron" />
    </button>

    <div
      v-if="open"
      :id="menuId"
      ref="menu"
      class="branch-popover"
      :style="`position-anchor: ${anchor}`"
      role="menu"
      :aria-label="t.gitBranches.menuButton"
      @keydown="onMenuKey"
    >
      <button
        ref="menuItems"
        type="button"
        class="menu-item"
        role="menuitem"
        data-action="remote-branches"
        @click="openRemote"
      >
        <span class="item-label">{{ t.gitBranches.remoteBranches }}</span>
        <span class="item-hint mono">{{ t.gitBranches.remoteCount(remoteCount) }}</span>
      </button>
      <button
        ref="menuItems"
        type="button"
        class="menu-item"
        role="menuitem"
        data-action="new-branch"
        :disabled="busy"
        @click="openNew"
      >
        <span class="item-label">{{ t.gitBranches.newBranch }}</span>
      </button>

      <div class="separator" role="separator"></div>
      <div class="heading">{{ t.gitBranches.localHeading }}</div>

      <LoadingNotice v-if="branches.read.kind === 'reading'" class="status-line" :label="t.gitBar.loading" />
      <p v-else-if="statusMessage" class="status-line">{{ statusMessage }}</p>
      <ul v-else class="branch-list">
        <li v-for="row in branchRows" :key="row.branch.name" class="branch-entry">
          <button
            type="button"
            class="icon-button trash-button"
            :data-delete-branch="row.branch.name"
            :disabled="row.deleteDisabled"
            :aria-label="row.deleteLabel"
            :title="row.deleteTitle"
            @click.stop="deleteLocal(row.branch)"
          >
            <AppIcon name="trash" />
          </button>
          <button
            ref="menuItems"
            type="button"
            class="menu-item branch-item"
            :class="{ current: row.branch.current, blocked: row.blocked }"
            role="menuitem"
            :data-branch="row.branch.name"
            :disabled="row.itemDisabled"
            :title="row.branch.name"
            @click="selectBranch(row.branch)"
          >
            <span class="mark" aria-hidden="true">{{ row.mark }}</span>
            <span class="item-label mono truncate">{{ row.branch.name }}</span>
            <span v-if="row.hint" class="item-hint">{{ row.hint }}</span>
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.branch-menu-root {
  position: relative;
  display: flex;
  flex: 0 1 auto;
  min-width: 0;
}

.branch-button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  max-width: 100%;
  padding: 2px 6px 2px 4px;
  color: var(--text);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.branch-button:hover,
.branch-button[aria-expanded='true'] {
  background: var(--hover);
}

.branch-name {
  min-width: 0;
  font: 600 var(--text-m) var(--mono);
}

.chevron {
  flex: none;
  width: 12px;
  height: 12px;
  color: var(--hidden);
}

.branch-popover {
  position: fixed;
  -webkit-app-region: no-drag;
  top: calc(anchor(bottom) + 4px);
  left: anchor(left);
  /* Reicht der Platz rechts vom Knopf nicht, endet das Menü 8px vor dem Fensterrand. */
  position-try-fallbacks: --branch-menu-window-edge;
  z-index: 60;
  box-sizing: border-box;
  width: min(320px, calc(100vw - 24px));
  max-height: min(440px, 70vh);
  padding: 4px;
  overflow: auto;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  box-shadow: var(--shadow-m);
}

@position-try --branch-menu-window-edge {
  left: auto;
  right: 8px;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 28px;
  padding: 4px 8px;
  color: var(--text);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  font-size: var(--text-s);
  text-align: left;
  cursor: pointer;
}

.menu-item:hover:not(:disabled) {
  background: var(--hover);
}

.menu-item:disabled {
  color: var(--hidden);
  cursor: default;
}

.item-label {
  flex: 1 1 auto;
  min-width: 0;
}

.item-hint {
  flex: none;
  color: var(--hidden);
  font-size: var(--text-xs, var(--text-s));
  font-variant-numeric: tabular-nums;
}

.mono {
  font-family: var(--mono);
}

.separator {
  height: 1px;
  margin: 4px 2px;
  background: var(--line);
}

.heading {
  padding: 4px 8px 2px;
  color: var(--hidden);
  font-size: var(--text-xs, var(--text-s));
  font-weight: 600;
}

.branch-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.branch-entry {
  display: flex;
  align-items: center;
  gap: 2px;
}

.trash-button {
  flex: none;
  width: 24px;
  height: 24px;
  color: var(--muted);
}

.trash-button:hover:not(:disabled) {
  color: var(--red);
}

.trash-button:disabled {
  opacity: 0.35;
}

.trash-button :deep(.ui-icon) {
  width: 13px;
  height: 13px;
}

.branch-item {
  flex: 1 1 auto;
  min-width: 0;
}

.mark {
  flex: none;
  width: 12px;
  color: var(--accent);
  font-weight: 700;
  text-align: center;
}

.status-line {
  margin: 0;
  padding: 6px 8px;
  color: var(--hidden);
  font-size: var(--text-s);
}
</style>

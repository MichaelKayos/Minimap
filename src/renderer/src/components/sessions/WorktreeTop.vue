<script setup lang="ts">
/**
 * Der Kopf über dem Raster in der Ansicht eines Worktrees (worktree-management/09,
 * Q28, wie im Clickdummy): der Name, darunter Zustand · Besitzer · `Branch ← Basis`,
 * die Aktionen und die Zähler der Status. Beim Hauptordner (Q29) nur der Branch,
 * ohne „Zusammenführen …“ und „Aufräumen“. Fehlt der Ordner, ist Öffnen gesperrt.
 * Abstände und Breite des Kopfs setzt EnvironmentView (`.top`), wie bei OverviewTop.vue.
 */
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { worktreeName } from '../../../../shared/git/worktrees'
import type { SessionStatus } from '../../../../shared/session'
import { api } from '../../app/api'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import { worktreeStateWord } from '../../sessions/worktree-facts'
import { cleanable, ownerParts, sessionsIn } from '../../sessions/worktree-list'
import { useGitBranchStore } from '../../stores/git-branch'
import { useSessionsStore } from '../../stores/sessions'
import { useWorkflowStore } from '../../stores/workflow'
import { useWorktreesStore } from '../../stores/worktrees'
import AppIcon from '../frame/AppIcon.vue'
import StatusCounts from './StatusCounts.vue'

const props = defineProps<{
  /** Der Worktree, wie Git ihn nennt; `null` der Hauptordner. */
  path: string | null
  /** Der Pfad der Umgebung: Ihn öffnet „Im Explorer öffnen“ beim Hauptordner. */
  environmentPath: string
  counts: { status: SessionStatus; count: number | undefined }[]
  showCounts: boolean
  statusFilter: SessionStatus | undefined
}>()
const emit = defineEmits<{ back: []; toggle: [status: SessionStatus]; showAll: [] }>()

const t = useMessages()
const store = useWorktreesStore()
const sessions = useSessionsStore()
const workflow = useWorkflowStore()
const gitBranch = useGitBranchStore()
const heading = useTemplateRef('heading')

const worktree = computed(() => store.worktrees.find(({ path }) => path === props.path))
const name = computed(() => (props.path === null ? t.value.sidebar.worktreeList.mainFolder : worktreeName(props.path)))
const missing = computed(() => worktree.value?.state?.kind === 'missing')
const state = computed(() => worktreeStateWord(worktree.value?.state))
const owner = computed(() =>
  worktree.value
    ? ownerParts(worktree.value.owner, (id) => workflow.features.find((one) => one.id === id)?.title)
    : undefined
)
const branch = computed(() => (props.path === null ? (gitBranch.branch ?? '') : (worktree.value?.branch ?? '')))
const base = computed(() => worktree.value?.base ?? '')
const canMerge = computed(() => store.offers.merge && !missing.value && worktree.value?.state?.kind !== 'merged')
const offerCleanUp = computed(
  () =>
    store.offers.cleanUp &&
    !!worktree.value &&
    cleanable(worktree.value, sessionsIn(sessions.inRaster, worktree.value.path))
)
const folder = computed(() => props.path ?? props.environmentPath)

// Der Branch des Hauptordners kommt vom selben Beobachter wie in der Statusleiste.
let releaseBranch: (() => void) | undefined
onMounted(() => (releaseBranch = gitBranch.watch()))
onBeforeUnmount(() => releaseBranch?.())

/** Wie OverviewTop.vue: Der Fokus landet auf der Überschrift, wenn die Ansicht kommt. */
defineExpose({ focusHeading: () => heading.value?.focus({ preventScroll: true }) })
</script>

<template>
  <div class="top worktree-top">
    <button
      type="button"
      class="button quiet back-link"
      :title="shortcut.titled(t.sessionDialogs.lists.backToGrid, 'backToGrid')"
      @click="emit('back')"
    >
      <AppIcon name="back" /> {{ t.sessionDialogs.lists.grid }}
    </button>
    <div class="overview-title">
      <h1 ref="heading" tabindex="-1" class="page-title">
        <AppIcon :name="path === null ? 'folder' : 'branch'" />
        <bdi>{{ name }}</bdi>
      </h1>
      <div class="list-buttons">
        <button v-if="path !== null" type="button" class="button" :disabled="!canMerge" @click="store.merge(path)">
          {{ t.sidebar.worktreeList.menu.merge }}
        </button>
        <button type="button" class="button open-folder" :disabled="missing" @click="store.openFolder(folder)">
          {{ t.sidebar.worktreeList.menu.openFolder[api.host.id] }}
        </button>
        <button
          type="button"
          class="button"
          :disabled="missing || !store.offers.shell"
          @click="store.openShell(folder)"
        >
          {{ t.sidebar.worktreeList.menu.openTerminal }}
        </button>
        <button v-if="offerCleanUp && path !== null" type="button" class="button" @click="store.cleanUp(path)">
          {{ t.sidebar.worktreeList.cleanUp }}
        </button>
      </div>
    </div>
    <p class="meta">
      <template v-if="path !== null">
        <template v-if="state">
          <span class="state" :class="{ missing }">{{ state }}</span>
          <span class="separator" aria-hidden="true">·</span>
        </template>
        <span class="owner">
          {{ owner?.feature ?? t.sidebar.worktreeList.noOwner }}
          <span v-if="owner?.number" class="number">{{ owner.number }}</span>
        </span>
        <template v-if="branch">
          <span class="separator" aria-hidden="true">·</span>
          <bdi class="mono branch">{{ branch }}</bdi>
        </template>
        <template v-if="base">
          <span class="separator">←</span>
          <bdi class="mono base">{{ base }}</bdi>
        </template>
      </template>
      <bdi v-else-if="branch" class="mono branch">{{ branch }}</bdi>
    </p>
    <StatusCounts
      v-if="showCounts"
      :counts="counts"
      :status-filter="statusFilter"
      @toggle="(status) => emit('toggle', status)"
      @show-all="emit('showAll')"
    />
  </div>
</template>

<style scoped>
.back-link {
  margin-bottom: 4px;
}

.overview-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}

.overview-title h1 {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  font-weight: 690;
}

.overview-title h1 svg {
  flex: none;
  width: 22px;
  height: 22px;
  color: var(--hidden);
}

.overview-title h1 bdi {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.list-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.meta {
  margin: 0 0 17px;
  color: var(--muted);
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}

.separator {
  margin-inline: 6px;
}

.state {
  color: var(--text);
  font-weight: 600;
}

.state.missing {
  color: var(--red);
}

.number {
  color: var(--hidden);
  font-family: var(--mono);
}

.mono {
  font-family: var(--mono);
  font-size: var(--text-s);
}
</style>

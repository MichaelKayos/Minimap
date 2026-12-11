<script setup lang="ts">
/**
 * Der Kopf über dem Raster in der Ansicht eines Worktrees (worktree-management/09,
 * Q28, wie im Clickdummy): der Name, darunter Zustand · Besitzer · `Branch ← Basis`,
 * darunter Commit, Zeit, Abstand zur Basis und Ordner (WorktreeFacts.vue,
 * worktree-management/16), die Aktionen und die Zähler der Status. Beim Hauptordner (Q29) nur der Branch,
 * ohne „Zusammenführen …“ und „Aufräumen“. Fehlt der Ordner, ist Öffnen gesperrt;
 * „Zusammenführen …“ fehlt dann wie bei „zusammengeführt“, wie im Clickdummy.
 * Darüber der Rückweg „Alle Sessions › Name“ ins ganze Raster (worktree-management/22).
 * Ist das Ticket erledigt und hat der Worktree Commits voraus, ist „Zusammenführen …“
 * hervorgehoben, ohne Primärknopf (höchstens einer je Ansicht); fehlt der Ordner,
 * bietet der Kopf „Eintrag entfernen …“, außer bei fremder Sperre (worktree-management/24).
 * Bei „nicht vorbereitet“ „Vorbereiten“, gesperrt mit dem Wort, was ihn hält (worktree-management/20).
 * Abstände und Breite des Kopfs kommen aus `.raster-top` (styles/pages.css), wie bei OverviewTop.vue.
 */
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { worktreeName } from '../../../../shared/git/worktrees'
import type { SessionStatus } from '../../../../shared/session'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useWorktreeOffers } from '../../composables/use-worktree-offers'
import { ticketDone } from '../../../../shared/git/worktree-preselect'
import { menuEntries, worktreeMenuCommands, type WorktreeMenuCommandId } from '../../../../shared/commands'
import { headerActions, heldLabels, worktreeMenuState } from '../../sessions/worktree-offers'
import { useGitBranchStore } from '../../stores/git-branch'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorktreesStore } from '../../stores/worktrees'
import { useWorktreePreparationStore } from '../../stores/worktree-preparation'
import AppIcon from '../ui/AppIcon.vue'
import StatusCounts from './StatusCounts.vue'
import WorktreeFacts from './WorktreeFacts.vue'
import WorktreeMeta from './WorktreeMeta.vue'

const props = defineProps<{
  /** Der Worktree, wie Git ihn nennt; `null` der Hauptordner. */
  path: string | null
  /** Der Pfad der Umgebung: Ihn öffnet „Im Explorer öffnen“ beim Hauptordner. */
  environmentPath: string
  counts: { status: SessionStatus; count: number | undefined }[]
  showCounts: boolean
  statusFilter: SessionStatus | undefined
}>()
const emit = defineEmits<{ toggle: [status: SessionStatus]; showAll: [] }>()

const t = useMessages()
const store = useWorktreesStore()
const preparation = useWorktreePreparationStore()
const offersOf = useWorktreeOffers()
const gitBranch = useGitBranchStore()
const workflow = useWorkflowStateStore()
const heading = useTemplateRef('heading')
const actions = useSidebarActions()

const worktree = computed(() => store.worktrees.find(({ path }) => path === props.path))
const name = computed(() => (props.path === null ? t.value.sidebar.worktreeList.mainFolder : worktreeName(props.path)))
const missing = computed(() => worktree.value?.state?.kind === 'missing')
const branch = computed(() => (props.path === null ? (gitBranch.branch ?? '') : (worktree.value?.branch ?? '')))
/** Ein fehlender oder schon zusammengeführter Worktree hat nichts zusammenzuführen. */
const showMerge = computed(() => props.path !== null && !missing.value && worktree.value?.state?.kind !== 'merged')
/**
 * „Vorbereiten“, „Aufräumen“, „Worktree entfernen …“ und „Eintrag entfernen …“
 * (worktree-management/11, 17, 18, 20, 24): dieselben Einträge wie im Menü ⋯,
 * mit dem Wort, warum einer gesperrt ist; ruhiger als dort (`headerActions`).
 */
const actionsOf = computed(() => {
  const known = worktree.value
  if (!known || props.path === null) return []
  const offers = offersOf(known)
  const state = worktreeMenuState(known, offers, store.offers, api.host.id)
  return headerActions(heldLabels(menuEntries(worktreeMenuCommands, t.value, state, api.host.id), offers), offers)
})
/** Ticket erledigt, Commits nicht zusammengeführt (Q17): „Zusammenführen …“ ist der nächste Schritt. */
const mergeNext = computed(
  () => worktree.value?.state?.kind === 'ahead' && ticketDone(worktree.value.owner, workflow.tickets)
)
const folder = computed(() => props.path ?? props.environmentPath)

/** Was ein Knopf aus `actionsOf` tut, wie im Menü ⋯ (WorktreeList.vue). */
function run(id: WorktreeMenuCommandId): void {
  const path = props.path
  if (path === null) return
  if (id === 'worktree-prepare') void preparation.open(path)
  else if (id === 'worktree-clean-up') store.cleanUp(path)
  else if (id === 'worktree-remove') store.removeWorktree(path)
  else if (id === 'worktree-remove-entry') store.removeEntry(path)
}

// Der Branch des Hauptordners kommt vom selben Beobachter wie in der Statusleiste.
let releaseBranch: (() => void) | undefined
onMounted(() => (releaseBranch = gitBranch.watch()))
onBeforeUnmount(() => releaseBranch?.())

/** Wie OverviewTop.vue: Der Fokus landet auf der Überschrift, wenn die Ansicht kommt. */
defineExpose({ focusHeading: () => heading.value?.focus({ preventScroll: true }) })
</script>

<template>
  <div class="top raster-top worktree-top">
    <p class="trail">
      <button type="button" class="text-button all-sessions" @click="actions.allSessions()">
        {{ t.sidebar.nav.allSessions }}
      </button>
      <span class="separator" aria-hidden="true">›</span>
      <bdi class="truncate">{{ name }}</bdi>
    </p>
    <div class="overview-title">
      <h1 ref="heading" tabindex="-1" class="page-title">
        <AppIcon :name="path === null ? 'folder' : 'branch'" />
        <bdi class="truncate">{{ name }}</bdi>
      </h1>
      <div class="list-buttons">
        <button
          v-if="showMerge && path !== null"
          type="button"
          class="button"
          :class="{ emphasised: mergeNext }"
          :disabled="!store.offers.merge"
          @click="store.merge(path)"
        >
          {{ t.sidebar.worktreeList.menu.merge }}
        </button>
        <button type="button" class="button open-folder" :disabled="missing" @click="store.openFolder(folder)">
          {{ t.sidebar.worktreeList.menu.openFolder[api.host.id] }}
        </button>
        <button type="button" class="button" :disabled="missing || !store.offers.shell" @click="store.openShell(path)">
          {{ t.sidebar.worktreeList.menu.openTerminal }}
        </button>
        <button
          v-for="action in actionsOf"
          :key="action.id"
          type="button"
          class="button"
          :disabled="!action.enabled"
          @click="run(action.id)"
        >
          {{ action.label }}
        </button>
      </div>
    </div>
    <WorktreeMeta :worktree="worktree" :branch="branch" />
    <WorktreeFacts :path="path" :folder="folder" />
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
/* Der nächste Schritt ohne Primärfläche: Die eine pro Ansicht kann „Neue Session“ sein (DESIGN.md). */
.button.emphasised:not(:disabled, [aria-disabled='true']) {
  border-color: var(--line-accent);
  background: var(--accent-bg);
  color: var(--accent);
  font-weight: 650;
}

.button.emphasised:hover:not(:disabled, [aria-disabled='true']) {
  border-color: var(--accent);
  background: var(--hover);
}

/* Der Rückweg über dem Namen: leise, der Name daneben nur zur Orientierung. */
.trail {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin: 0 0 4px;
  font-size: var(--text-s);
  color: var(--muted);
}

.trail .separator {
  flex: none;
}

.trail bdi {
  min-width: 0;
}

.overview-title {
  margin-bottom: 8px;
}

.overview-title h1 {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.overview-title h1 svg {
  flex: none;
  width: 22px;
  height: 22px;
  color: var(--hidden);
}

.overview-title h1 bdi {
  min-width: 0;
}
</style>

<script setup lang="ts">
/**
 * Der Kopf über dem Raster in der Ansicht eines Worktrees (worktree-management/09,
 * Q28, neu geordnet in 28): der Rückweg „Alle Sessions › Name“ (benannte `nav`, 33), der Name, darunter
 * der Zustand in Faktenwörtern mit Besitzer und `Branch ← Basis` (WorktreeMeta.vue)
 * und der eine Schritt mit den Werkzeugen (WorktreeActions.vue). Der Hauptordner
 * ist ein eigenes Objekt (31): seine Zeile (MainFolderMeta.vue) und nur die Werkzeuge.
 * Abstände und Breite des Kopfs kommen aus `.raster-top` (styles/pages.css), wie bei OverviewTop.vue.
 * Im Bereich Arbeitsstände (M15, Ticket 74) führt der Rückweg zu den Arbeitsständen.
 */
import { computed, useTemplateRef } from 'vue'
import { worktreeName } from '../../../../shared/git/worktrees'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useSidebarStore } from '../../stores/sidebar'
import { useWorktreesStore } from '../../stores/worktrees'
import AppIcon from '../ui/AppIcon.vue'
import MainFolderMeta from './MainFolderMeta.vue'
import WorktreeActions from './WorktreeActions.vue'
import WorktreeMeta from './WorktreeMeta.vue'
import CheckoutChoice from './CheckoutChoice.vue'
import WorktreeContexts from './WorktreeContexts.vue'

const props = defineProps<{
  /** Der Worktree, wie Git ihn nennt; `null` der Hauptordner. */
  path: string | null
  /** Der Pfad der Umgebung: Ihn meinen die Werkzeuge beim Hauptordner. */
  environmentPath: string
}>()

const t = useMessages()
const store = useWorktreesStore()
const heading = useTemplateRef('heading')
const actions = useSidebarActions()
const sidebar = useSidebarStore()
const inContexts = computed(() => sidebar.areaOf(props.environmentPath) === 'workContexts')
const back = () => (inContexts.value ? actions.openWorkContext() : actions.allSessions())

const worktree = computed(() => store.worktrees.find(({ path }) => path === props.path))
/** Ohne Ordner lässt sich die Kopie weder wählen noch zuordnen (Zustand „fehlt“). */
const missing = computed(() => worktree.value?.state?.kind === 'missing')
const name = computed(() => (props.path === null ? t.value.sidebar.worktreeList.mainFolder : worktreeName(props.path)))

/** Wie OverviewTop.vue: Der Fokus landet auf der Überschrift, wenn die Ansicht kommt. */
defineExpose({ focusHeading: () => heading.value?.focus({ preventScroll: true }) })
</script>

<template>
  <div class="top raster-top worktree-top">
    <nav class="trail" :aria-label="t.sidebar.worktreeList.trail">
      <button type="button" class="text-button all-sessions" @click="back()">
        {{ inContexts ? t.workContexts.title : t.sidebar.nav.allSessions }}
      </button>
      <span class="separator" aria-hidden="true">›</span>
      <bdi class="truncate">{{ name }}</bdi>
    </nav>
    <div class="overview-title">
      <h1 ref="heading" tabindex="-1" class="page-title inline-content">
        <AppIcon :name="path === null ? 'folder' : 'branch'" />
        <bdi class="truncate">{{ name }}</bdi>
      </h1>
      <CheckoutChoice :path="path" :environment-path="environmentPath" :missing="missing" />
    </div>
    <MainFolderMeta v-if="path === null" />
    <WorktreeMeta v-else :worktree="worktree" />
    <WorktreeActions :path="path" :environment-path="environmentPath" :worktree="worktree" />
    <WorktreeContexts :path="path" :environment-path="environmentPath" :missing="missing" />
  </div>
</template>

<style scoped>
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
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin-bottom: 8px;
}

.overview-title h1 svg {
  flex: none;
  width: 22px;
  height: 22px;
  color: var(--hidden);
}

.overview-title h1 {
  min-width: 0;
}

.overview-title h1 bdi {
  min-width: 0;
}
</style>

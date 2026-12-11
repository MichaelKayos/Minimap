<script setup lang="ts">
/**
 * Über dem Session-Baum der Seitenleiste (SidePanel.vue), wie im Klick-Dummy: das
 * Raster und die Features, je mit ihrer Zahl. Am Ende jeder Zeile ein kleines Plus:
 * bei „Alle Sessions“ der Dialog „Neue Session“ mit Optionen, bei „Features“ die
 * Features mit dem Dialog „Neues Feature“ (`use-sidebar-actions.ts`, app-rahmen/51).
 */
import { computed } from 'vue'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { isSimplePage } from '../../frame/pages'
import { isFullscreen } from '../../frame/workspace-view'
import { useViewStore } from '../../stores/view'
import { useWorkspaceSwitcherStore, workspaceSwitcherId } from '../../stores/workspace-switcher'
import { useInboxAttentionStore } from '../../stores/inbox-attention'
import { useInboxStore } from '../../stores/inbox'
import { useSessionsStore } from '../../stores/sessions'
import { useStartupStore } from '../../stores/startup'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowSessionsStore } from '../../stores/workflow-sessions'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import AppIcon from '../ui/AppIcon.vue'
import { visibleFeatures } from '../../workflow/feature-list'

const t = useMessages()
const sessions = useSessionsStore()
const inbox = useInboxStore()
const attention = useInboxAttentionStore()
const board = useWorkflowStateStore()
const boardSessions = useWorkflowSessionsStore()
const navigation = useWorkflowNavigationStore()
/** Solange Claude Code nicht bereit ist, ist das Plus bei „Alle Sessions“ aus und sagt warum (app-rahmen/32). */
const startup = useStartupStore()
const mainView = useViewStore()
const actions = useSidebarActions()
const switcher = useWorkspaceSwitcherStore()

/** Welche Übersicht der Hauptbereich zeigt, für `aria-current`. */
const place = computed(() => {
  if (mainView.page === 'inbox') return 'inbox'
  if (mainView.view.kind === 'open') return 'workspace'
  if (isFullscreen(mainView) || isSimplePage(mainView.page) || mainView.worktree) return undefined
  return mainView.workflowView ? 'features' : 'grid'
})

const sessionCount = computed(() => sessions.inRaster?.length)
const featureCount = computed(() => visibleFeatures(board.features, navigation.showSunset).length)
const needsYou = computed(() => boardSessions.needsYouTotal)
</script>

<template>
  <nav class="views" :aria-label="t.sidebar.nav.label">
    <div class="view-line">
      <button
        type="button"
        class="view-row"
        :aria-current="place === 'workspace' ? 'page' : undefined"
        @click="actions.workspace()"
      >
        <span class="name truncate">{{ t.environment.pane.workspace }}</span>
        <span class="count">{{ mainView.arrangementPanes.length }}</span>
      </button>
      <button
        type="button"
        class="view-add"
        data-workspace-side
        :aria-label="t.workspace.switch"
        :title="t.workspace.switch"
        :aria-expanded="switcher.expanded('start')"
        aria-haspopup="dialog"
        :aria-controls="workspaceSwitcherId"
        @click="switcher.show($event.currentTarget as HTMLElement, 'start')"
      >
        <AppIcon name="plus" />
      </button>
    </div>
    <div class="view-line">
      <button
        type="button"
        class="view-row"
        :aria-current="place === 'grid' ? 'page' : undefined"
        @click="actions.allSessions()"
      >
        <span class="name truncate">{{ t.sidebar.nav.allSessions }}</span>
        <span v-if="sessionCount !== undefined" class="count">{{ sessionCount }}</span>
      </button>
      <button
        type="button"
        class="view-add add-session"
        :disabled="!!startup.sessionBlock"
        :aria-label="t.sidebar.nav.newSessionWithOptions"
        :title="startup.sessionBlockText ?? shortcut.titled(t.sidebar.nav.newSessionWithOptions, 'new-session-dialog')"
        @click="actions.newSessionDialog()"
      >
        <AppIcon name="plus" />
      </button>
    </div>
    <div class="view-line">
      <button
        type="button"
        class="view-row"
        :aria-current="place === 'features' ? 'page' : undefined"
        :aria-label="needsYou ? t.workflow.needsYou.featuresButton(needsYou) : undefined"
        @click="actions.features()"
      >
        <span class="name truncate">{{ t.sidebar.nav.features }}</span>
        <span v-if="needsYou" class="count status-needs-you status-word">{{
          t.workflow.needsYou.count(needsYou)
        }}</span>
        <span v-else-if="board.features.length" class="count">{{ featureCount }}</span>
      </button>
      <button
        type="button"
        class="view-add add-feature"
        :aria-label="t.sidebar.nav.newFeature"
        :title="t.sidebar.nav.newFeature"
        @click="actions.newFeature()"
      >
        <AppIcon name="plus" />
      </button>
    </div>
    <div class="view-line">
      <button
        type="button"
        class="view-row"
        :aria-current="place === 'inbox' ? 'page' : undefined"
        @click="actions.inbox()"
      >
        <span class="name truncate">{{ t.inbox.title }}</span>
        <span v-if="attention.items.length" class="count status-needs-you status-word">
          <span class="status-dot" aria-hidden="true" />
          {{ t.workflow.needsYou.count(attention.items.length) }}
        </span>
        <span v-else class="count">{{ inbox.openCount }}</span>
      </button>
    </div>
  </nav>
</template>

<style scoped>
.views {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  padding: 0 var(--sidebar-row-end) 8px 8px;
  overflow: hidden;
  scrollbar-gutter: stable;
  scrollbar-width: thin;
}

.view-line {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-bottom: 1px;
  padding-inline-end: var(--sidebar-action-inset);
  border-radius: var(--radius-s);
}

.view-line:hover {
  background: var(--hover);
}

.view-line:has(> .view-row[aria-current='page']) {
  background: var(--selected);
}

/* Klein und ruhig am Ende von „Alle Sessions“ und „Features“, wie „Alle zuklappen“. */
.view-add {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  flex: none;
  padding: 0;
  color: var(--muted);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.view-add:hover:not(:disabled) {
  color: var(--text);
}

.view-add:disabled {
  opacity: 0.5;
  cursor: default;
}

.view-add:focus-visible {
  outline-offset: -2px;
}

.view-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  min-height: 30px;
  padding: 0 8px;
  color: var(--text);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  font: inherit;
  font-size: var(--text-m);
  text-align: left;
  cursor: pointer;
}

.view-row:focus-visible {
  outline-offset: -2px;
}

.view-row .name {
  flex: 1;
  min-width: 0;
}

.view-row .count {
  flex: none;
  color: var(--hidden);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

.view-row .count.status-needs-you {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--status-color);
}
</style>

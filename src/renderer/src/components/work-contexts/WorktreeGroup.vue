<script setup lang="ts">
/**
 * Die Gruppe Worktrees unter den Arbeitsständen (M15, D46, Ticket 74; ADR 0032, Clickdummy
 * `treeList`): ein Kopf zum Auf- und Zuklappen mit der Zahl der Worktrees, darunter die
 * bestehende Liste mit Hauptordner, Gruppen, Zustandswörtern, Ticketfortschritt und Sessions
 * (`WorktreeList.vue`) unverändert. Sie hängt nicht an Suche und Zustandsfilter der Arbeitsstände:
 * Kein Filter verbirgt einen Worktree. Zugeklappt bleibt die Liste geladen, damit Fokus und
 * zuletzt gewählte Zeile beim Aufklappen zurückkehren.
 */
import { nextTick, useId, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useWorktreeGroupStore } from '../../stores/worktree-group'
import { useWorktreesStore } from '../../stores/worktrees'
import WorktreeList from '../sessions/WorktreeList.vue'
import AppIcon from '../ui/AppIcon.vue'

const t = useMessages()
const group = useWorktreeGroupStore()
const worktrees = useWorktreesStore()
const actions = useSidebarActions()
const list = useTemplateRef('list')
const toggleButton = useTemplateRef('toggleButton')
const nameId = useId()
const bodyId = useId()
const countId = useId()

/**
 * Klappt auf und gibt der Liste den Fokus, etwa über „Gehe zu › Worktrees“. Ohne Zeile (kein Git,
 * Liste noch unbekannt) bekommt ihn der Kopf der Gruppe, damit er nicht verloren geht.
 */
async function focusList(): Promise<void> {
  group.open = true
  await nextTick()
  list.value?.focusList()
  if (!toggleButton.value?.parentElement?.contains(document.activeElement)) toggleButton.value?.focus()
}

/** Ein Wunsch aus dem Store (`focusRow`): die Zeile dieses Worktrees, sonst wie „Gehe zu › Worktrees“. */
watch(
  () => group.focusRequest,
  async (request) => {
    if (!request) return
    group.focusRequest = undefined
    group.open = true
    await nextTick()
    const rows = [...(toggleButton.value?.parentElement?.querySelectorAll<HTMLElement>('[data-worktree-item]') ?? [])]
    const row = rows.find((one) => (one.dataset['path'] ?? null) === request.path)
    if (row) row.focus()
    else await focusList()
  },
  { immediate: true }
)

defineExpose({ focusList })
</script>

<template>
  <section id="sidebar-panel-worktrees" class="worktree-group" role="region" :aria-labelledby="nameId">
    <button
      ref="toggleButton"
      type="button"
      class="group-toggle"
      :aria-expanded="group.open"
      :aria-controls="bodyId"
      :aria-labelledby="nameId"
      :aria-describedby="worktrees.worktrees.length ? countId : undefined"
      @click="group.toggle()"
    >
      <AppIcon name="right" />
      <span :id="nameId" class="name">{{ t.sidebar.worktreeList.label }}</span>
      <span v-if="worktrees.worktrees.length" :id="countId" class="count">{{ worktrees.worktrees.length }}</span>
    </button>
    <div v-show="group.open" :id="bodyId" class="group-body">
      <WorktreeList ref="list" @open-worktree="actions.openWorktree" @open-session="actions.open" />
    </div>
  </section>
</template>

<style scoped>
/* Unter den Arbeitsständen mit einer Linie wie der Abschnitt Sessions im Workspace; höchstens drei Fünftel. */
.worktree-group {
  display: flex;
  flex: 0 1 auto;
  flex-direction: column;
  min-height: 0;
  max-height: 60%;
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px solid var(--line);
}

.group-toggle {
  display: flex;
  flex: none;
  align-items: center;
  gap: 6px;
  min-width: 0;
  height: 28px;
  margin: 0 8px 4px;
  padding: 0 8px;
  color: var(--muted);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  font-size: var(--text-s);
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.group-toggle:hover {
  color: var(--text);
  background: var(--hover);
}

.group-toggle:focus-visible {
  outline-offset: -2px;
}

.group-toggle :deep(.ui-icon) {
  flex: none;
  width: 12px;
  height: 12px;
  transform: rotate(90deg);
  transition: transform 0.12s ease-out;
}

.group-toggle[aria-expanded='false'] :deep(.ui-icon) {
  transform: none;
}

.name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.count {
  color: var(--hidden);
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}

.group-body {
  display: flex;
  flex: 0 1 auto;
  flex-direction: column;
  min-height: 0;
}

@media (prefers-reduced-motion: reduce) {
  .group-toggle :deep(.ui-icon) {
    transition: none;
  }
}
</style>

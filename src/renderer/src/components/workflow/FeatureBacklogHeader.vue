<script setup lang="ts">
/** Der Kopf des Feature Backlogs: Titel, der Umschalter zu den Releases (releases/04), Basisordner und Zählung, „braucht dich“, die Aktionen, darunter „Kosten“ (kosten/06), und „⋯“. */
import { computed } from 'vue'
import type { NeedsYouEntry } from '../../../../shared/workflow/backlog'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useViewStore } from '../../stores/view'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import AppIcon from '../ui/AppIcon.vue'
import BacklogMoreMenu from './BacklogMoreMenu.vue'
import FeatureNeedsYouLine from './FeatureNeedsYouLine.vue'
import BacklogViewSwitch from './releases/BacklogViewSwitch.vue'

defineEmits<{ package: [] }>()
const props = defineProps<{
  epicMode: boolean
  epicCount: number
  visibleCount: number
  openTotal: number
  needsYou: readonly NeedsYouEntry[]
  configureTitle: string | undefined
}>()

const board = useWorkflowStateStore()
const workflowDialogs = useWorkflowDialogsStore()
const view = useViewStore()
const t = useMessages()

/** „Neues Epic“ und „Neues Feature“ erst, wenn es Features oder Epics gibt; sonst führt der leere Zustand. */
const canCreate = computed(() => board.features.length > 0 || props.epicMode)

const actions = useSidebarActions()

/** „Workflow konfigurieren“ führt zum Abschnitt „Workflow › Board“ der Einstellungen (app-rahmen/90, Entscheidung 11). */
function configure(): void {
  if (board.config) void actions.settings('workflow')
}

function newEpic(): void {
  if (board.config) workflowDialogs.openEpic({ kind: 'new' })
}
</script>

<template>
  <header>
    <div class="title-row">
      <div class="heading">
        <div class="title-line">
          <h1 id="features-title" tabindex="-1" class="page-title">{{ t.workflow.features.title }}</h1>
          <BacklogViewSwitch />
        </div>
        <p v-if="board.snapshot" class="meta">
          <span class="visually-hidden">{{ t.workflow.features.rootLabel }}</span>
          <code class="root" :title="t.workflow.features.rootLabel">{{ board.snapshot.root }}/</code>
          <span aria-hidden="true">·</span>
          <template v-if="epicMode">
            <span>{{ t.workflow.features.epics.count(epicCount) }}</span>
            <span aria-hidden="true">·</span>
          </template>
          <span>{{ t.workflow.features.count(visibleCount) }}</span>
          <template v-if="visibleCount">
            <span aria-hidden="true">·</span>
            <span>{{ t.workflow.features.openTickets(openTotal) }}</span>
          </template>
        </p>
        <!-- Entscheidung 20: Was dich braucht, ist immer auf dem ersten Bildschirm genannt. -->
        <FeatureNeedsYouLine v-if="needsYou.length" :entries="needsYou" />
      </div>
      <div class="actions">
        <button
          v-if="board.features.length"
          type="button"
          class="button quiet"
          data-work-package
          @click="$emit('package')"
        >
          <AppIcon name="layers" /> {{ t.workflow.features.workPackage.open }}
        </button>
        <!-- Die Kosten des Ordners (kosten/06): eigene Seite, die Feature-Liste selbst zeigt keine Beträge. -->
        <button type="button" class="button quiet" data-open-costs @click="view.navigate({ type: 'costs' })">
          <AppIcon name="table" /> {{ t.costs.title }}
        </button>
        <button
          type="button"
          class="button quiet"
          :aria-disabled="!board.config"
          :title="configureTitle"
          @click="configure"
        >
          <AppIcon name="settings" /> {{ t.workflow.features.configure }}
        </button>
        <button
          v-if="canCreate"
          type="button"
          class="button quiet"
          :aria-disabled="!board.config"
          :title="configureTitle"
          @click="newEpic"
        >
          <AppIcon name="layers" /> {{ t.workflow.features.epics.newEpic }}
        </button>
        <button v-if="canCreate" type="button" class="button" @click="workflowDialogs.openNewFeature()">
          <AppIcon name="plus" /> {{ t.workflow.features.newFeature }}
        </button>
        <BacklogMoreMenu @import="workflowDialogs.show({ kind: 'import' })" />
      </div>
    </div>
  </header>
</template>

<style scoped src="./feature-list-heading.css"></style>

<style scoped>
.meta .root {
  font-family: var(--mono);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}
</style>

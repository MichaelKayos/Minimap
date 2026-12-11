<script setup lang="ts">
/** Der Kopf der Seite eines Epics: der Weg zurück, Titel, Beschreibung, Stand und die Aktionen. */
import type { EpicCard } from '../../../../shared/workflow/backlog'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import AppIcon from '../ui/AppIcon.vue'
import EpicChips from './EpicChips.vue'
import EpicStand from './EpicStand.vue'

defineProps<{ card: EpicCard; configureTitle: string | undefined }>()

const board = useWorkflowStateStore()
const navigation = useWorkflowNavigationStore()
const workflowDialogs = useWorkflowDialogsStore()
const t = useMessages()

/* Epics eintragen, bearbeiten und Features zuordnen (workflow-board/50): erst, wenn die Konfiguration gelesen ist. */
function registerEpic(id: string): void {
  if (board.config) workflowDialogs.openEpic({ kind: 'register', id })
}
function editEpic(id: string): void {
  if (board.config) workflowDialogs.openEpic({ kind: 'edit', id })
}
function assignInto(id: string): void {
  if (board.config) workflowDialogs.openEpic({ kind: 'assign', id })
}
</script>

<template>
  <header>
    <button
      type="button"
      class="button quiet back back-link"
      :title="t.workflow.board.backTitle"
      @click="navigation.showFeatures()"
    >
      <AppIcon name="back" /> {{ t.workflow.board.back }}
    </button>
    <div class="title-row">
      <div class="heading">
        <div class="name-line">
          <h1 id="features-title" tabindex="-1" class="page-title" :class="{ 'epic-id': !card.listed }">
            {{ card.title }}
          </h1>
          <button
            v-if="card.listed"
            type="button"
            class="icon-button square edit"
            :aria-label="t.workflow.features.epics.editLabel"
            :title="t.workflow.features.epics.editLabel"
            :aria-disabled="!board.config || undefined"
            @click="editEpic(card.id)"
          >
            <AppIcon name="rename" />
          </button>
        </div>
        <p class="meta">
          <span>{{ t.workflow.features.epics.noun }}</span>
          <span aria-hidden="true">·</span>
          <code>{{ card.id }}</code>
          <template v-if="card.members.length">
            <span aria-hidden="true">·</span>
            <span>{{ t.workflow.features.count(card.members.length) }}</span>
          </template>
        </p>
        <p v-if="card.listed && card.description" class="page-description">{{ card.description }}</p>
        <p v-else-if="!card.listed" class="page-description">
          {{ t.workflow.features.epics.unlistedPage(card.featureCount) }}
        </p>
        <div v-if="card.members.length" class="epic-summary">
          <EpicChips :attention="card.sums" class="summary-chips" />
          <EpicStand :sums="card.sums" />
        </div>
      </div>
      <!-- Neben „Neues Feature“ immer „Features zuordnen …“; ein nicht eingetragenes Epic lässt sich hier eintragen (Entscheidung 18). -->
      <div class="actions">
        <button
          v-if="!card.listed"
          type="button"
          class="button"
          :aria-disabled="!board.config"
          :title="configureTitle"
          @click="registerEpic(card.id)"
        >
          {{ t.workflow.features.epics.register }}
        </button>
        <button
          type="button"
          class="button quiet"
          :aria-disabled="!board.config"
          :title="configureTitle"
          @click="assignInto(card.id)"
        >
          {{ t.workflow.features.epics.assign }}
        </button>
        <button type="button" class="button" @click="workflowDialogs.openNewFeature(card.id)">
          <AppIcon name="plus" /> {{ t.workflow.features.newFeature }}
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped src="./feature-list-heading.css"></style>

<style scoped>
/* Derselbe Kopf wie im Board eines Features, mit dem Weg zurück darüber. */
.epic-id {
  font-family: var(--mono);
  font-weight: 400;
}

.name-line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.name-line .edit .ui-icon {
  width: 16px;
  height: 16px;
}

.page-description {
  max-width: 70ch;
  margin: 2px 0 0;
  color: var(--muted);
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}

.epic-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  width: min(100%, 640px);
  margin-top: 6px;
}

.epic-summary :deep(.bar) {
  flex: 1 1 200px;
  min-width: 120px;
}

.epic-summary :deep(.counts),
.epic-summary .summary-chips {
  justify-content: flex-start;
}
</style>

<script setup lang="ts">
/**
 * Der gewählte Reiter im Editor eines Arbeitsstands (Ticket 53, 54, 56, 58, 62, 64, 67, 76). Im Inhalt
 * öffnet „Struktur“ die Struktur an seiner Stelle (Clickdummy `content`). Die Versionen stehen mit den
 * erfassten Ereignissen in ihrem eigenen Reiter. Inhalt und Struktur sind gesperrt, solange der
 * Stand abgeschlossen oder archiviert ist.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { EditorSection, WorkContextView } from '../../work-contexts/editor'
import type { WorkContext } from '../../../../shared/work-contexts/model'
import AppIcon from '../ui/AppIcon.vue'
import WorkContextEntries from './WorkContextEntries.vue'
import WorkContextEvents from './WorkContextEvents.vue'
import WorkContextRights from './WorkContextRights.vue'
import WorkContextStructure from './WorkContextStructure.vue'
import WorkContextSessions from './WorkContextSessions.vue'
import WorkContextReviews from './WorkContextReviews.vue'
import WorkContextDerivations from './WorkContextDerivations.vue'
import WorkContextExchange from './WorkContextExchange.vue'
import WorkContextVersions from './WorkContextVersions.vue'

defineProps<{ context: WorkContext; locked: boolean; keys: string[]; sections: EditorSection[] }>()
const view = defineModel<WorkContextView>('view', { required: true })

const t = useMessages()
const words = computed(() => t.value.workContextStructure.views)
const content = computed(() => view.value === 'content' || view.value === 'structure')
</script>

<template>
  <div v-if="content" class="panel">
    <div class="toolbar">
      <button
        type="button"
        class="button small quiet"
        :aria-pressed="view === 'structure'"
        @click="view = view === 'structure' ? 'content' : 'structure'"
      >
        <AppIcon name="list" /> {{ words.structure }}
      </button>
    </div>
    <fieldset class="plain" :disabled="locked">
      <WorkContextStructure v-if="view === 'structure'" :id="context.id" :keys="keys" />
      <WorkContextEntries v-else :id="context.id" :revision="context.revision" :sections="sections" />
    </fieldset>
  </div>
  <div v-else-if="view === 'versions'" class="panel">
    <WorkContextVersions :context="context" />
    <WorkContextEvents :context="context" />
  </div>
  <WorkContextRights v-else-if="view === 'rights'" :id="context.id" :keys="keys" />
  <WorkContextSessions v-else-if="view === 'sessions'" :id="context.id" />
  <WorkContextReviews v-else-if="view === 'reviews'" :id="context.id" />
  <WorkContextDerivations v-else-if="view === 'derivations'" :id="context.id" />
  <WorkContextExchange v-else :id="context.id" />
</template>

<style scoped>
.panel {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}

.toolbar {
  display: flex;
  gap: 6px;
  margin-inline-start: -8px;
}

.toolbar [aria-pressed='true'] {
  color: var(--text);
  background: var(--selected);
}

.plain {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
</style>

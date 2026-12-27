<script setup lang="ts">
/**
 * „Name und Verknüpfungen“ eines Arbeitsstands (M15, Ticket 53, 57, 75): Name, Verknüpfungen und
 * Arbeitskopien, aufgeklappt aus der Zeile im Kopf oder dem Zustandsmenü statt dauerhaft über den
 * Reitern. Den Namen sperrt ein abgeschlossener oder archivierter Stand; Verknüpfungen bleiben änderbar.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextDraftsStore } from '../../stores/work-context-drafts'
import { WORK_CONTEXT_LIMITS, type WorkContext } from '../../../../shared/work-contexts/model'
import WorkContextCheckouts from './WorkContextCheckouts.vue'
import WorkContextLinks from './WorkContextLinks.vue'

const props = defineProps<{ context: WorkContext; title: string; locked: boolean }>()

const t = useMessages()
const drafts = useWorkContextDraftsStore()
const heading = computed(() => t.value.workContexts.editor.details)

function rename(event: Event): void {
  drafts.rename(props.context.id, props.context.revision, (event.target as HTMLInputElement).value)
}
</script>

<template>
  <section class="details" :aria-label="heading">
    <fieldset class="name" :disabled="locked">
      <label class="field">
        <span class="caption">{{ t.workContexts.name }}</span>
        <input type="text" :value="title" :maxlength="WORK_CONTEXT_LIMITS.title" @input="rename" />
      </label>
    </fieldset>
    <WorkContextLinks :id="context.id" />
    <WorkContextCheckouts :id="context.id" />
  </section>
</template>

<style scoped>
.details {
  display: grid;
  gap: 14px;
  padding: 12px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.name {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.field {
  display: grid;
  gap: 4px;
}

.caption {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>

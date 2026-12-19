<script setup lang="ts">
/**
 * Kopf des Editors eines Arbeitsstands (M15, Ticket 53, 57, 58; Clickdummy `editor`): Brotkrume mit
 * dem Namen, Titel, „Neue Session“ und, nur mit Entwurf, Bestätigen und Verwerfen. Darunter das
 * Zustandswort als Menü (`WorkContextLifecycle.vue`) mit dem Zustand des Inhalts als Wort, dann
 * Verknüpfung und Arbeitskopie als kurze Zeile. Abschließen fragt hier eigens nach (D11); der eine
 * helle Knopf ist Bestätigen, ohne Entwurf die Frage nach dem Abschluss.
 */
import { computed, ref, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useWorkContextStart } from '../../composables/use-work-context-start'
import { useWorkContextLifecycleStore } from '../../stores/work-context-lifecycle'
import type { WorkContext } from '../../../../shared/work-contexts/model'
import AppIcon from '../ui/AppIcon.vue'
import WorkContextLifecycle from './WorkContextLifecycle.vue'
import WorkContextRefs from './WorkContextRefs.vue'

const props = defineProps<{
  title: string
  context: WorkContext | undefined
  editable: boolean
  status: string
  problem: string | null | undefined
  details: boolean
  detailsId: string
}>()
const emit = defineEmits<{ confirm: []; discard: []; details: [] }>()

const t = useMessages()
const actions = useSidebarActions()
const start = useWorkContextStart()
const lifecycle = useWorkContextLifecycleStore()
const text = computed(() => t.value.workContexts.editor)
const words = computed(() => t.value.workContextLifecycle)
const state = computed(() => props.context?.state ?? 'active')
/** Hinweis zu einem Zustand außer „aktiv“, sonst nichts. */
const notice = computed(() => (state.value === 'active' ? undefined : words.value.notices[state.value]))
const conflicts = computed(() => props.context?.conflicts.length ?? 0)
const confirming = ref(false)
const completing = ref(false)
watch(
  () => props.context?.id,
  () => (confirming.value = false)
)

async function complete(id: string): Promise<void> {
  completing.value = true
  try {
    await lifecycle.setState(id, 'complete')
    confirming.value = false
  } finally {
    completing.value = false
  }
}
</script>

<template>
  <header>
    <nav class="crumbs" :aria-label="t.workContexts.editor.path">
      <button type="button" class="button quiet back-link" @click="actions.openWorkContext()">
        {{ t.workContexts.title }}
      </button>
      <span class="separator" aria-hidden="true">/</span>
      <span class="current truncate" aria-current="page">{{ title }}</span>
    </nav>
    <div class="title-row">
      <h1 class="page-title">{{ title }}</h1>
      <div v-if="context" class="actions">
        <template v-if="editable">
          <button type="button" class="button primary" @click="emit('confirm')">{{ text.confirm }}</button>
          <button type="button" class="button" @click="emit('discard')">{{ text.discard }}</button>
        </template>
        <button type="button" class="button" @click="start(context.id)">
          <AppIcon name="plus" /> {{ t.workContextSessions.newSession }}
        </button>
      </div>
    </div>
    <div class="meta">
      <WorkContextLifecycle
        v-if="context"
        v-model:confirming="confirming"
        :context="context"
        @details="emit('details')"
      />
      <span v-else class="state">{{ t.workContexts.states[state] }}</span>
      <template v-if="notice"> · {{ notice }}</template>
      · <span role="status">{{ status }}</span>
      <template v-if="conflicts"> · {{ text.conflicts(conflicts) }}</template>
      <template v-if="problem"> · {{ problem }}</template>
    </div>
    <div v-if="context && confirming" class="control-row" role="group" :aria-label="words.confirmComplete">
      <span role="status">{{ words.confirmComplete }}</span>
      <button
        type="button"
        class="button small"
        :class="{ primary: !editable }"
        :disabled="completing"
        @click="complete(context.id)"
      >
        {{ words.actions.complete }}
      </button>
      <button type="button" class="button small" @click="confirming = false">{{ words.keepWorking }}</button>
    </div>
    <WorkContextRefs
      v-if="context"
      :id="context.id"
      :expanded="details"
      :controls="detailsId"
      @toggle="emit('details')"
    />
  </header>
</template>

<style scoped>
.crumbs {
  display: flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
  max-width: 100%;
  color: var(--muted);
}

.crumbs .current {
  min-width: 0;
  font-size: var(--text-s);
}

.meta {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.state {
  color: var(--text);
}
</style>

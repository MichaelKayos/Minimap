<script setup lang="ts">
/**
 * Wissensquellen einer Session (M15, Ticket 63; D12, D14, D33, D54; Clickdummy Weg 04). Die
 * Zielsession wählt der Nutzer ausdrücklich, bevor er etwas verknüpft. Je Stand: Projekt, Zustand,
 * Version (dynamisch oder fest) und als Wort, ob die Quelle nur verknüpft, freigegeben, bestätigt,
 * tatsächlich verwendet oder widerrufen ist. Nachladen öffnet die Auswahl der Abschnitte.
 */
import { computed, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSessionsStore } from '../../stores/sessions'
import { useWorkContextSourcesStore } from '../../stores/work-context-sources'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import SessionSourceLoad from './SessionSourceLoad.vue'
import SessionSourcePick from './SessionSourcePick.vue'
import SessionSourceList from './SessionSourceList.vue'

const props = defineProps<{ session?: string }>()
const emit = defineEmits<{ close: [] }>()

const t = useMessages()
const words = computed(() => t.value.workContextSources)
const sources = useWorkContextSourcesStore()
const sessions = useSessionsStore()
const natives = computed(() => (sessions.sessions ?? []).filter((item) => item.kind === 'native' && !item.archived))
/** Die Zielsession mit ihrem Titel, sonst ihrer Kennung. */
const targetName = computed(
  () => natives.value.find((item) => item.id === sources.session)?.title ?? sources.session ?? ''
)
const problem = computed(() => sources.problem && t.value.workContexts.problems[sources.problem.reason])

watch(
  () => props.session,
  (session) => void sources.choose(session),
  { immediate: true }
)
</script>

<template>
  <ModalDialog
    class="modal-dialog session-sources"
    :busy="sources.busy"
    return-focus
    aria-labelledby="session-sources-title"
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <h1 id="session-sources-title">{{ words.title }}</h1>
      <button
        type="button"
        class="button quiet close"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <div class="body">
      <SessionSourcePick v-if="!sources.session" :sessions="natives" />
      <SessionSourceList v-else :session="sources.session" :target="targetName" />
      <p v-if="problem" role="alert">{{ problem }}</p>
    </div>
    <div class="actions">
      <button type="button" class="button primary" @click="emit('close')">{{ words.done }}</button>
    </div>
    <SessionSourceLoad v-if="sources.preview" :session="targetName" />
  </ModalDialog>
</template>

<style scoped>
/* Rahmen und Knopfleiste: `modal-dialog` in styles/dialogs.css. */
.session-sources {
  width: min(560px, calc(100vw - 24px));
}

.body {
  display: grid;
  gap: 12px;
  max-height: min(70vh, 640px);
  padding: 12px 16px;
  overflow: auto;
}

.actions {
  display: flex;
  justify-content: end;
  padding: 12px 16px;
}
</style>

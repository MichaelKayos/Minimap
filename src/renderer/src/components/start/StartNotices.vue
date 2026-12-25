<script setup lang="ts">
import { useTemplateRef } from 'vue'
import type { RecentEnvironment } from '../../../../shared/environment'
import type { WindowNotice } from '../../../../shared/contract/app'
import { useStartMessages } from '../../composables/use-start-i18n'
import { failureText, type ActionFailure } from '../../start/start-page'
import ErrorDetails from '../ui/ErrorDetails.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'

/** Die Hinweise der Startseite über der Liste; was sie schließt oder wiederholt, entscheidet `StartPage`. */
defineProps<{
  notice: WindowNotice | undefined
  actionFailure: ActionFailure | undefined
  /** Der eben entfernte Eintrag, solange „Rückgängig“ geht. */
  forgotten: RecentEnvironment | undefined
  overviewFailed: boolean
  busy: boolean
  /** Es entsteht gerade ein Sandbox-Projekt; nur mit `busy`. */
  creatingSandbox: boolean
}>()
defineEmits<{ closeNotice: []; closeFailure: []; undo: []; retry: [] }>()

const t = useStartMessages()
const undoButton = useTemplateRef<HTMLButtonElement>('undoButton')
/** Nach dem letzten entfernten Eintrag landet der Fokus hier. */
defineExpose({
  get undoButton() {
    return undoButton.value
  }
})
</script>

<template>
  <div class="notices">
    <div v-if="notice" class="notice window-notice" :role="notice.calm ? 'status' : 'alert'">
      <p>{{ notice.message }}</p>
      <p v-if="notice.detail" class="notice-detail">{{ notice.detail }}</p>
      <button type="button" class="button quiet" @click="$emit('closeNotice')">
        {{ t.environment.view.closeNotice }}
      </button>
    </div>
    <div v-if="actionFailure" class="notice error" role="alert">
      <p>{{ failureText(t, actionFailure) }}</p>
      <ErrorDetails v-if="actionFailure.error" :error="actionFailure.error" />
      <button type="button" class="button quiet" @click="$emit('closeFailure')">
        {{ t.environment.view.closeNotice }}
      </button>
    </div>
    <p v-if="forgotten" class="undo" role="status">
      <span>{{ t.start.forgotten(forgotten.name) }}</span>
      <button ref="undoButton" type="button" class="button quiet" @click="$emit('undo')">{{ t.start.undo }}</button>
    </p>
    <p v-if="overviewFailed" class="overview-failed" role="status">
      <span>{{ t.start.overviewFailed }}</span>
      <button type="button" class="button quiet" @click="$emit('retry')">{{ t.start.retry }}</button>
    </p>
  </div>
  <!-- Neben dem Kasten, nicht darin: Nur für Vorleser, die Liste darf dabei nicht rutschen. -->
  <LoadingNotice v-if="busy" class="visually-hidden" :label="creatingSandbox ? t.sandbox.creating : t.start.opening" />
</template>

<style scoped>
/* Hinweise: über der Liste, eng zum Kopf, mit Luft zur Überschrift darunter. */
.notices {
  display: grid;
  gap: 8px;
  margin-top: 24px;
}

.notices:empty {
  display: none;
}

.notice {
  display: grid;
  justify-items: start;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  background: var(--surface);
  overflow-wrap: anywhere;
}

.notice.error {
  border-color: var(--red-line);
  background: var(--red-bg);
}

.notice p {
  margin: 0;
}

.notice .notice-detail {
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
}

.undo,
.overview-failed {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  margin: 0;
  color: var(--muted);
}
</style>

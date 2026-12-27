<script setup lang="ts">
/**
 * Was im Raster neben „Neue Session“ steht, solange es keine Kacheln zeigt
 * (EnvironmentView.vue): der Fehler beim Laden, das Laden oder bei leerem Raster
 * der nächste Schritt (L7, U4).
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSessionsStore } from '../../stores/sessions'
import ErrorDetails from '../ui/ErrorDetails.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import NativeHistoryNotice from '../sessions/NativeHistoryNotice.vue'

defineProps<{ empty: boolean }>()

const store = useSessionsStore()
const t = useMessages()
/** Der Satz um „/bg“ herum; das Kommando selbst steht als Code. */
const hint = computed(() => {
  const [before = '', after = ''] = t.value.environment.view.emptyHint.split('/bg')
  return { before, after }
})
</script>

<template>
  <NativeHistoryNotice />
  <div v-if="store.failure" class="notice" role="alert">
    {{ t.environment.view.loadFailed(store.failure.text) }}
    <ErrorDetails :error="store.failure" />
  </div>
  <LoadingNotice v-else-if="!store.sessions" :label="t.environment.view.loading" />
  <div v-else-if="empty && !store.nativeFailure" class="empty-raster">
    <h2>{{ t.environment.view.empty }}</h2>
    <p>{{ hint.before }}<code>/bg</code>{{ hint.after }}</p>
  </div>
</template>

<style scoped>
.notice {
  margin: 0;
  color: var(--muted);
  overflow-wrap: anywhere;
}

/* Unter der Karte „Neue Session“, an ihrer linken Kante. */
.empty-raster {
  display: grid;
  gap: 4px;
  max-width: 52ch;
  padding-inline: 2px;
}

.empty-raster h2 {
  margin: 0;
  color: var(--text);
  font-size: var(--text-m);
  font-weight: 600;
}

.empty-raster p {
  margin: 0;
  color: var(--muted);
  line-height: 1.5;
}

.empty-raster code {
  padding: 1px 5px;
  color: var(--text);
  font-family: var(--mono);
  font-size: 0.92em;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}
</style>

<script setup lang="ts">
/**
 * Was im Raster neben „Neue Session“ steht, solange es keine Kacheln zeigt
 * (EnvironmentView.vue): der Fehler beim Laden, das Laden oder bei leerem Raster
 * der nächste Schritt (L7, U4).
 */
import { useMessages } from '../i18n'
import { useSessionsStore } from '../stores/sessions'
import ErrorDetails from './ErrorDetails.vue'
import LoadingNotice from './LoadingNotice.vue'

defineProps<{ empty: boolean }>()

const store = useSessionsStore()
const t = useMessages()
</script>

<template>
  <div v-if="store.failure" class="notice" role="alert">
    {{ t.environment.view.loadFailed(store.failure.text) }}
    <ErrorDetails :error="store.failure" />
  </div>
  <LoadingNotice v-else-if="!store.sessions" :label="t.environment.view.loading" />
  <p v-else-if="empty" class="notice empty-raster">{{ t.environment.view.empty }}</p>
</template>

<style scoped>
.notice {
  margin: 0;
  color: var(--muted);
  overflow-wrap: anywhere;
}

/* Neben der Karte „Neue Session“, mittig zu ihr. */
.empty-raster {
  align-self: center;
  max-width: 36ch;
  line-height: 1.5;
}
</style>

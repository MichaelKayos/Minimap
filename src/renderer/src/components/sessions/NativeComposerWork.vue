<script setup lang="ts">
/**
 * Was am Eingabefeld zum Arbeitsstand der Session steht (M15): der Grundkontext (`NativeWorkContext`, Ticket 58),
 * die bestätigte Übergabe des neuen Chats (`NativeContinuationDraft`, Ticket 70) und die Arbeitskopie
 * (`SessionFolder`, Ticket 75). Ohne eigenes Element: Die Teile stehen wie bisher direkt im Formular.
 */
import { computed } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import NativeWorkContext from './NativeWorkContext.vue'
import NativeContinuationDraft from './NativeContinuationDraft.vue'
import SessionFolder from './SessionFolder.vue'

const props = defineProps<{ sessionId: SessionId; snapshot: NativeSnapshot | undefined; cwd: string | undefined }>()
/** Noch kein Auftrag in dieser Session. */
const fresh = computed(() => props.snapshot?.phase === 'free' && !props.snapshot.lastRun)
</script>

<template>
  <NativeWorkContext :session-id="sessionId" :fresh="fresh" />
  <NativeContinuationDraft
    v-if="snapshot"
    :session-id="sessionId"
    :provider-id="snapshot.providerId"
    :phase="snapshot.phase"
  />
  <SessionFolder v-if="cwd" :cwd="cwd" />
</template>

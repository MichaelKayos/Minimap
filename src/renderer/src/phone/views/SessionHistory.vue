<script setup lang="ts">
/**
 * Der Verlauf einer Session, die das Handy nur liest: Nachrichten und aufklappbare Werkzeuge wie in der Leseansicht der
 * App, am Ende, worauf sie wartet. Der Rechner schickt nur das Ende; Älteres kommt auf Antippen davor.
 */
import { computed } from 'vue'
import type { RemoteHistory, RemoteView } from '../../../../shared/remote'
import ReadingLine from '../../components/sessions/ReadingLine.vue'
import WaitingCard from '../../components/sessions/WaitingCard.vue'
import { useMessages } from '../../composables/use-i18n'
import { besideRequest, groupHistory, waitingRequest } from '../../sessions/reading'
import { providerShortName } from '../../sessions/session-identity'
import { useRemoteText } from '../composables/use-remote-text'
import MessageText from './MessageText.vue'

const props = defineProps<{
  view: RemoteView
  /** Fehlt, solange der Rechner keinen Verlauf lesen konnte. */
  history: RemoteHistory | undefined
  loading: boolean
  provider: string
}>()
defineEmits<{ earlier: [] }>()
const t = useRemoteText()
const messages = useMessages()
const assistant = computed(() => providerShortName(props.provider, messages.value.providerSettings) || t.value.agent)
const request = computed(() => waitingRequest(props.view, props.history?.entries ?? []))
const rows = computed(() =>
  groupHistory(besideRequest(props.history?.entries ?? [], request.value), props.history?.from)
)
</script>

<template>
  <div class="history">
    <button v-if="history?.from" type="button" class="button earlier" :disabled="loading" @click="$emit('earlier')">
      {{ t.earlier }}
    </button>
    <p v-if="!rows.length && !request" class="empty">{{ t.empty }}</p>
    <ReadingLine v-for="row in rows" :key="row.key" v-slot="{ text }" :row="row" :assistant="assistant">
      <MessageText class="message-body" :text="text" />
    </ReadingLine>
    <WaitingCard v-if="request" :request="request" />
  </div>
</template>

<style scoped>
.history {
  --reading-gutter: 72px;

  container-type: inline-size;
  padding-top: 8px;
}

.earlier {
  display: block;
  margin: 4px auto 8px;
}

/* Fingerbreit wie die Knöpfe (`phone.css`). */
.history :deep(summary) {
  min-height: 44px;
  box-sizing: border-box;
}
</style>

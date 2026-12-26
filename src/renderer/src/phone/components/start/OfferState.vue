<script setup lang="ts">
/** Warum sich gerade nichts starten lässt: der Hinweis, die Anbieter, die nicht gehen, und der Weg, es noch einmal zu lesen. */
import { computed } from 'vue'
import type { RemoteOffer } from '../../../../../shared/remote'
import { useMessages } from '../../../composables/use-i18n'
import { providerShortName } from '../../../sessions/session-identity'
import { useConnection } from '../../composables/use-connection'
import { useRemoteText } from '../../composables/use-remote-text'

const props = defineProps<{
  hint: string | undefined
  offer: RemoteOffer | undefined
  /** Ob ein Anbieter zur Wahl steht. */
  chosen: boolean
  failed: boolean
}>()
defineEmits<{ retry: [] }>()
const t = useRemoteText()
const messages = useMessages()
const { online } = useConnection()
/** Ohne Wahl steht hier, welche Anbieter gerade nicht gehen, mit ihrem Zustand als Wort. */
const missing = computed(() =>
  (props.chosen ? [] : (props.offer?.providers ?? [])).flatMap(({ id, state }) =>
    state === 'ready'
      ? []
      : [`${providerShortName(id, messages.value.providerSettings)} ${t.value.providerState[state]}`]
  )
)
</script>

<template>
  <p v-if="hint" class="state" role="status">{{ hint }}</p>
  <p v-for="line in missing" :key="line" class="state">{{ line }}</p>
  <button v-if="failed" type="button" class="button" :disabled="!online" @click="$emit('retry')">{{ t.retry }}</button>
</template>

<style scoped>
.state {
  margin: 12px 0 0;
  color: var(--muted);
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}
</style>

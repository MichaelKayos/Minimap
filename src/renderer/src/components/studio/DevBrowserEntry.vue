<script setup lang="ts">
/**
 * „Dev-Browser öffnen“ (agent-driven-interactions/61) im Kopf einer Terminal-Session und im Interaktionsrahmen:
 * öffnet den Prototyp, den das Studio-Register dieser Session zuordnet, oder holt seinen Tab zurück. Ohne
 * zugeordneten Prototyp fehlt der Eintrag. Kann der Agent der Session den Dev-Browser nicht bedienen (Anbieter;
 * nach dem ersten Öffnen auch: nicht aus dem Studio gestartet), steht der Grund als Wort daneben. Eine native
 * Session hat ihre eigene Vorschau im Composer (N47). Nach `/bg` läuft dieselbe Session unter einer neuen ID weiter
 * (`replaces`): Kopf, Rahmen und Register dürfen verschiedene IDs dieser Kette nennen.
 */
import { computed, ref } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import { sessionByAnyId } from '../../../../shared/session'
import { devProviderCapability } from '../../../../shared/studio/dev-browser'
import { useMessages } from '../../composables/use-i18n'
import { useSessionsStore } from '../../stores/sessions'
import { useStudioDevStore } from '../../stores/studio-dev'
import { useStudioStore } from '../../stores/studio'

const props = defineProps<{ sessionId?: SessionId | undefined }>()

const t = useMessages()
const studio = useStudioStore()
const sessions = useSessionsStore()
const dev = useStudioDevStore()
const busy = ref(false)

const session = computed(() => props.sessionId && sessionByAnyId(sessions.sessions ?? [], props.sessionId))
/** Alle IDs dieser Session: die genannte, die jetzige und die, die sie ersetzt. */
const ids = computed(() => {
  const known = session.value
  return new Set([props.sessionId, ...(known ? [known.id, ...(known.replaces ?? [])] : [])])
})
const shown = computed(
  () =>
    !!props.sessionId &&
    session.value?.kind !== 'native' &&
    studio.prototypes.some((entry) => entry.kind === 'editable' && ids.value.has(entry.session))
)
const off = computed(() => {
  const via = props.sessionId ? dev.via.get(props.sessionId) : undefined
  const capability = devProviderCapability(session.value || {}, via)
  return capability.on ? undefined : t.value.studio.check.offReasons[capability.reason]
})

async function open(): Promise<void> {
  if (busy.value || !props.sessionId) return
  busy.value = true
  try {
    await dev.openFor(props.sessionId)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <span v-if="shown" class="dev-browser-entry">
    <button type="button" class="button quiet small" :disabled="busy" data-test="dev-browser-open" @click="open">
      {{ t.studioDev.open }}
    </button>
    <span v-if="off" class="word" data-test="dev-browser-off">{{ off }}</span>
  </span>
</template>

<style scoped>
.dev-browser-entry {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.word {
  color: var(--muted);
}
</style>

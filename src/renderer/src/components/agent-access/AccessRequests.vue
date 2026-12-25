<script setup lang="ts">
/**
 * Was die Agenten-API im Stapel unten rechts vom Nutzer will (`OperationStack.vue`): zuoberst der leise Vorschlag eines
 * Agenten (`AccessSuggestion.vue`, agenten-zugriff/10), darunter die offenen Anfragen (17): eine Karte zur Zeit, ihr
 * Kopf zählt die übrigen; nach „Erteilen“ oder „Ablehnen“ folgt die nächste. Hatte die Karte den Fokus, geht er
 * weiter (`access-focus.ts`), nie ins Leere (Impeccable-Kritik). Schlägt die Antwort fehl, bleibt die Karte und nennt
 * den Grund.
 */
import { computed, watch } from 'vue'
import type { AccessDuration, GrantLevel } from '../../../../shared/agent-api/access'
import { holderKey } from '../../../../shared/agent-api/caller'
import { useAccessRefocus } from '../../composables/access-focus'
import { useFollowers } from '../../composables/use-followers'
import { useAgentAccessStore } from '../../stores/agent-access'
import { SETTLE_MS, useAgentSteeringStore } from '../../stores/agent-steering'
import { useEnvironmentStore } from '../../stores/environment'
import AccessRequest from './AccessRequest.vue'
import AccessSuggestion from './AccessSuggestion.vue'

/** `below`: was im Stapel darunter steht; ändert es sich, verschiebt es die Karte. */
const props = defineProps<{ below: string }>()
const store = useAgentAccessStore()
const environments = useEnvironmentStore()
useFollowers([{ follow: () => store.follow() }])

const first = computed(() => store.access.requests[0])
const key = computed(() => (first.value ? `${holderKey(first.value.holder)}@${first.value.since}` : ''))
const folder = computed(() => environments.environment?.name ?? '')
/** Der Grund gehört zur Karte seines Aufrufers; die Karte eines anderen beginnt ohne. */
const failure = computed(() => {
  const failed = store.failure
  return failed?.where === 'request' && first.value && failed.holder === holderKey(first.value.holder)
    ? failed.text
    : undefined
})

const answer = useAccessRefocus(key)

/**
 * Rückt eine Karte an die Stelle eines Vorschlags (agenten-zugriff/10), neu oder von einem Hinweis darunter
 * hochgeschoben, gilt ein Klick, der schon unterwegs war, nicht
 * „Erteilen“: So führt kein Agent den Nutzer mit „Öffnen“ zu mehr Zugriff.
 */
const steering = useAgentSteeringStore()
let settled = -Infinity
watch(
  [key, () => props.below],
  () => {
    if (steering.suggestedWithin(SETTLE_MS)) settled = performance.now() + SETTLE_MS
  },
  { flush: 'sync' }
)

function grant(level: GrantLevel, duration: AccessDuration): void {
  if (first.value && performance.now() >= settled) void answer(store.grant(first.value.holder, level, duration))
}

function decline(): void {
  if (first.value) void answer(store.decline(first.value.holder))
}
</script>

<template>
  <AccessSuggestion />
  <AccessRequest
    v-if="first"
    :key="key"
    :request="first"
    :folder="folder"
    :count="store.access.requests.length"
    :failure="failure"
    @grant="grant"
    @decline="decline"
  />
</template>

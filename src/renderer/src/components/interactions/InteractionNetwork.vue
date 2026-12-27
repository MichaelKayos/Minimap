<script setup lang="ts">
/**
 * Die Netzaufrufe einer eigenen Seite im vertrauenswürdigen Rahmen der Frage (agent-driven-interactions/35, Q32,
 * sicherheit.md „Host vermittelt konkrete freigegebene Anfrage mit Methode, Ziel und sichtbaren Daten“): je Aufruf
 * Methode, Ziel, Zweck, die gesendeten Daten, Entscheidung und letzter Abruf als Wort, dazu Ablehnen, Einmal,
 * Bis Widerruf (nur `GET`) oder Widerrufen. Alles steht aus dem Inhalt des Agenten, nichts aus der Seite. Eine
 * Entscheidung wirkt ab dem nächsten Laden; darum meldet die Liste sie (`decided`), wie die Dateien (Ticket 10).
 */
import { computed, watch } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { FileDecision } from '../../../../shared/interactions/file-access'
import { useMessages } from '../../composables/use-i18n'
import { networkChoicesOf, networkDataOf } from '../../interactions/network-words'
import { useInteractionAccessStore } from '../../stores/interaction-access'

/** `guest`: der Gast des Rahmens; ein neuer hat abgerufen und ein Einmalrecht verbraucht, darum neu lesen. */
const props = defineProps<{ item: FrameItem; locked: boolean; guest?: string | false | undefined }>()
const emit = defineEmits<{ decided: [] }>()

const t = useMessages()
const access = useInteractionAccessStore()
const requests = computed(() => access.network[props.item.interactionId] ?? [])

watch(
  () => [props.item.interactionId, props.item.version, props.guest] as const,
  ([id]) => void access.loadNetwork(id),
  { immediate: true }
)

async function decide(requestId: string, choice: FileDecision | 'revoke'): Promise<void> {
  const { interactionId, version } = props.item
  if (await access.decideNetwork(interactionId, version, requestId, choice)) emit('decided')
}
</script>

<template>
  <section v-if="requests.length > 0" class="network" :aria-label="t.interactionAccess.network.heading">
    <h2 class="network-heading">{{ t.interactionAccess.network.heading }}</h2>
    <ul class="network-list">
      <li
        v-for="request in requests"
        :key="request.id"
        class="request"
        role="group"
        :aria-label="t.interactionAccess.network.item(request.method, request.url, request.purpose)"
        :data-test="`network-${request.id}`"
      >
        <code class="request-target">{{ request.method }} {{ request.url }}</code>
        <span class="request-purpose">{{ request.purpose }}</span>
        <span class="request-state" role="status" :data-state="request.decision">{{
          t.interactionAccess.files.decision[request.decision]
        }}</span>
        <span v-if="request.outcome" class="request-state" role="status" :data-state="request.outcome">{{
          t.interactionAccess.network.outcome[request.outcome]
        }}</span>
        <span class="request-actions">
          <button
            v-for="choice in networkChoicesOf(request)"
            :key="choice"
            type="button"
            class="button quiet"
            :disabled="locked || access.deciding === `${item.interactionId}/network/${request.id}`"
            :data-test="`network-${choice}`"
            @click="decide(request.id, choice)"
          >
            {{ t.interactionAccess.files.choice[choice] }}
          </button>
        </span>
        <div v-if="networkDataOf(request).length > 0" class="request-data" data-test="network-data">
          <span class="request-data-label">{{ t.interactionAccess.network.data }}</span>
          <pre class="request-data-lines">{{ networkDataOf(request).join('\n') }}</pre>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.network {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.network-heading {
  margin: 0;
  font-size: var(--text-s);
  color: var(--muted);
}

.network-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Ziel, Zweck und Stand umbrechen auf schmalen Flächen; die Aktionen stehen rechts, die Daten darunter. */
.request {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
}

.request-target {
  overflow-wrap: anywhere;
}

.request-purpose {
  color: var(--muted);
  overflow-wrap: anywhere;
}

.request-actions {
  display: flex;
  gap: 6px;
  margin-inline-start: auto;
}

.request-data {
  display: flex;
  flex-basis: 100%;
  gap: 8px;
  min-width: 0;
}

.request-data-label {
  color: var(--muted);
  font-size: var(--text-s);
}

.request-data-lines {
  margin: 0;
  max-height: 8em;
  overflow: auto;
  font-size: var(--text-s);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>

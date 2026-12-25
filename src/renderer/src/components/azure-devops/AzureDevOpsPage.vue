<script setup lang="ts">
/**
 * Die Seite „Azure DevOps“ im Ribbon: ohne bestätigte Verbindung das Verbinden (azure-devops/02), sonst der Kopf des
 * Backlogs mit „Abrufen“ (azure-devops/03) und die Rückfrage eines Abrufs (azure-devops/04). „Trennen“ verwirft auch
 * eine unbestätigte Verbindung. Stand und Liste (azure-devops/05) kommen aus den Dateien; gelesen werden sie einmal je
 * Verbindung, wenn sich Dateien ändern und wenn das Fenster wieder vorn ist.
 */
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import {
  BACKLOG_PATH,
  CONNECTION_PATH,
  connectionKey,
  type AzureConnection
} from '../../../../shared/azure-devops/connection'
import { useDomEvent } from '../../composables/use-dom-event'
import { useFollowers } from '../../composables/use-followers'
import { useAzureMessages } from '../../composables/use-azure-messages'
import { usePageHeading } from '../../composables/use-page-heading'
import { useAzureBacklogStore } from '../../stores/azure-backlog'
import { useAzureBacklogListStore } from '../../stores/azure-backlog-list'
import { useAzureDevOpsStore } from '../../stores/azure-devops'
import AzureBody from './AzureBody.vue'
import AzureOverwrite from './AzureOverwrite.vue'
import AzureQuestion from './AzureQuestion.vue'
import AzureReason from './AzureReason.vue'
import AzureStand from './AzureStand.vue'

const t = useAzureMessages()
const store = useAzureDevOpsStore()
const backlog = useAzureBacklogStore()
const list = useAzureBacklogListStore()
const heading = useTemplateRef('heading')
usePageHeading(heading)

const connected = computed(() => (store.state?.kind === 'connected' ? store.state.connection : undefined))
/** Trennen lässt sich, was in der Datei steht, bestätigt oder nicht; eine laufende Prüfung bricht man ab. */
const removable = computed(() => (store.state?.kind === 'checking' ? undefined : store.connection))
/** Was die Rückfrage meint, solange sie offen ist. */
const asked = ref<AzureConnection>()

/** Der Stand der Verbindung in einem Wert; fehlt, bis er einmal gelesen ist. */
const shown = computed(
  () => store.state && `${store.state.kind} ${store.connection ? connectionKey(store.connection) : ''}`
)

function load(): void {
  void backlog.refresh()
  void list.refresh()
}
/** Liest die Verbindung neu, dann `rest`; bei einer anderen Verbindung liest schon, wer ihr folgt. */
async function refresh(rest: () => void): Promise<void> {
  const before = shown.value
  await store.refresh()
  if (shown.value === before) rest()
}
// Den Stand des Backlogs bringt die Meldung selbst mit.
const filesChanged = (): void => void refresh(() => void list.refresh())
useFollowers([{ follow: () => backlog.follow() }, { follow: () => list.follow(filesChanged) }])
onMounted(() => store.refresh())
useDomEvent('window', 'focus', () => refresh(load))

async function fetchItems(): Promise<void> {
  await backlog.fetch()
  if (backlog.reason === 'changed') await store.refresh()
}

// Eine andere Verbindung hat andere Dateien und einen anderen letzten Abruf. Beim ersten Lesen steht noch keine fest:
// Dann bleibt, was die Seite zuletzt zeigte.
watch(
  shown,
  (now, before) => {
    if (now === undefined) return
    list.show(store.connection)
    if (before !== undefined) backlog.reset()
    // Die Prüfung ändert an den Dateien nichts; ihr Ende liest neu.
    if (before === undefined || store.state?.kind !== 'checking') load()
  },
  { immediate: true }
)

function disconnect(): void {
  const from = asked.value
  asked.value = undefined
  if (from) void store.disconnect(from)
}

// Wechselt der Stand, verschwindet der Knopf, der ihn auslöste. Der Fokus geht dann an die Überschrift statt verloren.
watch([() => store.state?.kind, () => !!backlog.running], async () => {
  await nextTick()
  if (document.activeElement === document.body) heading.value?.focus({ preventScroll: true })
})
</script>

<template>
  <section class="page" :aria-label="t.azureDevOps.title">
    <header>
      <div class="title-row">
        <h1 ref="heading" class="page-title" tabindex="-1">{{ t.azureDevOps.title }}</h1>
        <div v-if="removable" class="actions">
          <button type="button" class="button quiet" :disabled="!!backlog.running" @click="asked = removable">
            {{ t.azureDevOps.disconnect }}
          </button>
          <template v-if="connected">
            <button v-if="backlog.running" type="button" class="button" @click="backlog.cancel()">
              {{ t.azureDevOps.cancel }}
            </button>
            <button v-else type="button" class="button primary" @click="fetchItems">{{ t.azureDevOps.fetch }}</button>
          </template>
        </div>
      </div>
      <AzureStand v-if="connected" :connection="connected" />
      <AzureReason v-if="connected && store.reason" :reason="store.reason" />
    </header>
    <AzureBody v-if="store.state" />
    <AzureQuestion
      v-if="asked"
      :title="t.azureDevOps.disconnectTitle"
      :action="t.azureDevOps.disconnect"
      @close="asked = undefined"
      @confirm="disconnect"
    >
      <dl class="facts">
        <dt>{{ t.azureDevOps.removed }}</dt>
        <dd class="mono">{{ CONNECTION_PATH }}</dd>
        <dt>{{ t.azureDevOps.kept }}</dt>
        <dd class="mono">{{ BACKLOG_PATH }}</dd>
      </dl>
    </AzureQuestion>
    <AzureOverwrite v-if="backlog.question" :key="backlog.question.id" :question="backlog.question" />
  </section>
</template>

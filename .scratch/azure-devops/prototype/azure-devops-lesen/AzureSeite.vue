<script setup lang="ts">
/** Die Seite „Azure DevOps“ im Ribbon: ohne bestätigte Verbindung das Formular, sonst das Backlog. */
import { computed, onUnmounted, ref, watch } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import { currentLocale } from '@src/renderer/src/composables/use-i18n'
import LoadingNotice from '@src/renderer/src/components/ui/LoadingNotice.vue'
import { connection, fetchedAt, workItems, type WorkItem } from './daten'
import { reasonOf } from './zustaende'
import { useTexte } from './texte'
import Verbinden from './Verbinden.vue'
import Frage from './Frage.vue'
import BacklogListe from './BacklogListe.vue'
import WorkItemDatei from './WorkItemDatei.vue'
import Grund from './Grund.vue'

const t = useTexte()
const { state, load, isOn } = useClickdummy()
const all = ref(workItems(load, isOn('lange-namen')))
const opened = ref<WorkItem>()
const fetched = ref(true)
const connecting = computed(() => /^(verbinden|grund)/.test(state.value))
const running = computed(() => state.value === 'laeuft')
const reason = computed(() => (connecting.value ? undefined : reasonOf(state.value)))
/** Dateien aus dem Repository, die dieser Rechner nie abgerufen hat. */
const shared = ref(false)
const items = computed(() => (state.value === 'leer' || !(fetched.value || shared.value) ? [] : all.value))
const edited = computed(() => items.value.filter((entry) => entry.edited))
const number = (value: number) => value.toLocaleString(currentLocale())
const time = computed(() => fetchedAt.toLocaleString(currentLocale(), { dateStyle: 'short', timeStyle: 'short' }))

const total = all.value.length
const done = ref(Math.round(total * 0.4))
let timer: ReturnType<typeof setInterval> | undefined
const keepsStand = ['laeuft', 'abgebrochen', 'trennen']
watch(
  state,
  (next) => {
    if (next !== 'laeuft') clearInterval(timer)
    if (['verbinden-fremd', 'verbinden-geaendert', 'bestaetigt'].includes(next)) shared.value = true
    else if (next === 'verbinden' || next === 'neu') shared.value = false
    if (next === 'neu' || next === 'bestaetigt') fetched.value = false
    else if (!keepsStand.includes(next)) fetched.value = true
    if (next === 'datei') opened.value ??= all.value[2]
  },
  { immediate: true }
)
/** Ein Klick auf „Abrufen“ läuft durch; der Zustand `laeuft` aus dem Panel bleibt stehen. */
function fetchItems() {
  const before = edited.value.length
  done.value = 0
  state.value = 'laeuft'
  timer = setInterval(() => {
    done.value = Math.min(total, done.value + Math.ceil(total / 6))
    if (done.value === total) state.value = before ? 'ueberschreiben' : 'backlog'
  }, 500)
}
onUnmounted(() => clearInterval(timer))

function overwrite() {
  const [, removed] = edited.value
  all.value = all.value.filter((entry) => entry.id !== removed?.id).map((entry) => ({ ...entry, edited: false }))
  state.value = 'backlog'
}
function open(entry: WorkItem) {
  opened.value = entry
  state.value = 'datei'
}
</script>

<template>
  <Verbinden v-if="connecting"><BacklogListe v-if="shared" :items="all" :collapsed="load" @open="open" /></Verbinden>
  <WorkItemDatei v-else-if="state === 'datei' && opened" :item="opened" @back="state = 'backlog'" />
  <section v-else class="page" :aria-label="t.title">
    <header>
      <div class="title-row">
        <h1 class="page-title">{{ t.title }}</h1>
        <div class="actions">
          <button class="button quiet" :disabled="running" @click="state = 'trennen'">{{ t.disconnect }}</button>
          <button v-if="running" class="button" @click="state = 'abgebrochen'">{{ t.cancel }}</button>
          <button v-else class="button primary" @click="fetchItems">{{ t.fetch }}</button>
        </div>
      </div>
      <p class="stand">
        <span>{{ connection.organization }} / {{ connection.project }}</span>
        <span>{{ fetched ? `${t.state} ${time}` : shared ? t.neverHere : t.never }}</span>
        <span v-if="fetched || shared">{{ number(items.length) }} {{ t.open }}</span>
        <span v-if="edited.length">{{ number(edited.length) }} {{ t.editedCount }}</span>
      </p>
      <LoadingNotice v-if="running" :label="`${t.fetching} · ${number(done)} ${t.of} ${number(total)}`" />
      <Grund v-if="reason" :reason="reason" />
    </header>
    <BacklogListe v-if="items.length" class="body" :items="items" :collapsed="load" :focused="opened?.id" @open="open" />
    <div v-else class="body">
      <p v-if="fetched" class="notice" role="status">{{ t.none }}</p>
    </div>
  </section>
  <Frage
    v-if="state === 'ueberschreiben'"
    :title="t.editedTitle"
    :action="t.overwrite"
    :second="t.keep"
    danger
    @close="state = 'abgebrochen'"
    @second="state = 'backlog'"
    @confirm="overwrite"
  >
    <ul class="files">
      <li v-for="(entry, index) in edited" :key="entry.id">
        <span
          ><code>{{ entry.id }}.md</code> {{ entry.title }}</span
        ><small>{{ index === 1 ? t.willRemove : t.willUpdate }}</small>
      </li>
    </ul>
  </Frage>
  <Frage
    v-if="state === 'trennen'"
    :title="t.disconnectTitle"
    :action="t.disconnect"
    @close="state = 'backlog'"
    @confirm="state = 'verbinden'"
  >
    <dl class="facts">
      <dt>{{ t.removed }}</dt>
      <dd class="mono">.minimap/azure-devops/connection.json</dd>
      <dt>{{ t.kept }}</dt>
      <dd class="mono">.minimap/azure-devops/backlog/</dd>
    </dl>
  </Frage>
</template>

<style scoped>
.stand {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 6px;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-m);
}
.stand span {
  overflow-wrap: anywhere;
}
.stand span:not(:last-child)::after {
  margin-inline-start: 6px;
  content: '·';
}
.files {
  max-height: 45vh;
  margin: 0;
  padding: 6px 16px;
  overflow: auto;
  list-style: none;
}
.files li {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 2px 12px;
  padding: 8px 0;
  overflow-wrap: anywhere;
}
.files li + li {
  border-top: 1px solid var(--line);
}
.files code {
  font-family: var(--mono);
}
.files small {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>

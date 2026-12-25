<script setup lang="ts">
/**
 * Die Dialoge der Release-Planung auf `WorkflowDialog`: der Diff der gesammelten Änderungen (D16), „Neues Ticket …“
 * im Release mit oder ohne Feature (D17), „Neues Release …“ und „Veröffentlichen …“ mit offenen Tickets (D9).
 */
import { computed, reactive, ref, watch } from 'vue'
import DiffTable from '@src/renderer/src/components/ui/DiffTable.vue'
import WorkflowDialog from '@src/renderer/src/components/workflow/WorkflowDialog.vue'
import { TODAY } from './daten'
import { useDates, useDraft } from './kontext'
import ZustandWort from './ZustandWort.vue'

const { planning, view, t, record } = useDraft()
const date = useDates()

const dialog = computed(() => view.dialog)
const close = (): void => void (view.dialog = undefined)

// Diff
function save(): void {
  for (const file of planning.diffs.value) record('write', { path: file.path })
  planning.save()
  close()
}

// Neues Ticket
const ticket = reactive({ title: '', feature: '' })
const ticketVersion = computed(() => (dialog.value?.kind === 'ticket' ? dialog.value.version : ''))
const slug = (text: string): string =>
  text
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
const ticketPath = computed(() => {
  const home = planning.featureOf(ticket.feature)
  const taken = home
    ? home.tickets.map((one) => Number(one.number))
    : planning.loose.map((one) => Number(one.number))
  const number = String(Math.max(0, ...taken) + 1).padStart(2, '0')
  const folder = home ? `.scratch/${home.id}/issues` : '.scratch/releases/tickets'
  return `${folder}/${number}-${slug(ticket.title) || '…'}.md`
})
function createTicket(): void {
  if (!ticket.title.trim()) return
  record('ticket', { path: ticketPath.value })
  planning.createTicket(ticketVersion.value, ticket.title.trim(), ticket.feature)
  close()
}

// Neues Release
const release = reactive({ version: '', name: '', planned: '' })
function createRelease(): void {
  if (!release.version.trim()) return
  record('release', { path: `.scratch/releases/plan/${release.version}.md` })
  planning.createRelease(release.version.trim(), release.name.trim(), release.planned)
  close()
}

// Veröffentlichen
const publishing = computed(() => (dialog.value?.kind === 'publish' ? planning.releaseOf(dialog.value.version) : undefined))
const others = computed(() =>
  planning.openReleases.value.filter((one) => one.version !== publishing.value?.version).map((one) => one.version)
)
const openTickets = computed(() =>
  publishing.value ? planning.releaseTickets(publishing.value).filter((one) => one.state !== 'done') : []
)
const doneCount = computed(() =>
  publishing.value ? planning.releaseTickets(publishing.value).filter((one) => one.state === 'done').length : 0
)
/** Je offenem Ticket das Ziel-Release; leer heißt weglassen. */
const moves = ref<Record<string, string>>({})
function all(to: string): void {
  moves.value = Object.fromEntries(openTickets.value.map((one) => [one.id, to]))
}
function publish(): void {
  const version = publishing.value?.version
  if (!version) return
  record('publish', { version, moves: moves.value })
  planning.publish(version, moves.value)
  view.tab = 'pipeline'
  close()
}

watch(
  dialog,
  (next) => {
    if (next?.kind === 'ticket') Object.assign(ticket, { title: '', feature: '' })
    if (next?.kind === 'release') Object.assign(release, { version: '', name: '', planned: '' })
    if (next?.kind === 'publish') all(others.value[0] ?? '')
  },
  { immediate: true }
)

defineExpose({
  fillTicket: (title: string) => (ticket.title = title),
  fillRelease: (version: string, name: string, planned: string) => Object.assign(release, { version, name, planned })
})
</script>

<template>
  <WorkflowDialog v-if="dialog?.kind === 'diff'" :title="t.diff.title" wide @close="close" @submit="save">
    <section v-for="file in planning.diffs.value" :key="file.path" class="file">
      <h2>{{ file.path }}</h2>
      <div class="diff"><DiffTable :view="file.view" wrap /></div>
    </section>
    <template #actions>
      <span class="summary">{{ t.changes(planning.changeCount.value) }} · {{ t.diff.files(planning.diffs.value.length) }}</span>
      <button type="button" class="button" @click="close">{{ t.diff.cancel }}</button>
      <button type="submit" class="button primary">{{ t.diff.confirm }}</button>
    </template>
  </WorkflowDialog>

  <WorkflowDialog v-else-if="dialog?.kind === 'ticket'" :title="t.ticket.title(dialog.version)" @close="close" @submit="createTicket">
    <label class="field">
      <span class="caption">{{ t.ticket.name }}</span>
      <input v-model="ticket.title" type="text" maxlength="200" required autofocus />
    </label>
    <label class="field">
      <span class="caption">{{ t.ticket.feature }}</span>
      <select v-model="ticket.feature">
        <option value="">{{ t.ticket.none }}</option>
        <option v-for="feature in planning.features" :key="feature.id" :value="feature.id">{{ feature.title }}</option>
      </select>
    </label>
    <div class="field">
      <span class="caption">{{ t.ticket.result }}</span>
      <p class="path">{{ ticketPath }}</p>
    </div>
    <template #actions>
      <button type="button" class="button" @click="close">{{ t.diff.cancel }}</button>
      <button type="submit" class="button primary">{{ t.ticket.confirm }}</button>
    </template>
  </WorkflowDialog>

  <WorkflowDialog v-else-if="dialog?.kind === 'release'" :title="t.release.title" @close="close" @submit="createRelease">
    <label class="field">
      <span class="caption">{{ t.release.version }}</span>
      <input v-model="release.version" type="text" maxlength="40" required autofocus placeholder="0.3.0" />
    </label>
    <label class="field">
      <span class="caption">{{ t.release.name }} <small>{{ t.release.optional }}</small></span>
      <input v-model="release.name" type="text" maxlength="120" />
    </label>
    <label class="field">
      <span class="caption">{{ t.release.planned }} <small>{{ t.release.optional }}</small></span>
      <input v-model="release.planned" type="date" />
    </label>
    <div class="field">
      <span class="caption">{{ t.release.result }}</span>
      <p class="path">.scratch/releases/plan/{{ release.version || '…' }}.md</p>
    </div>
    <template #actions>
      <button type="button" class="button" @click="close">{{ t.diff.cancel }}</button>
      <button type="submit" class="button primary">{{ t.release.confirm }}</button>
    </template>
  </WorkflowDialog>

  <WorkflowDialog
    v-else-if="dialog?.kind === 'publish' && publishing"
    :title="t.publish.title(publishing.version)"
    wide
    @close="close"
    @submit="publish"
  >
    <p class="shipped">{{ t.publish.shipped(doneCount) }}</p>
    <div class="field">
      <span class="caption">{{ t.publish.date }}</span>
      <p class="plain-value">{{ date(TODAY) }}</p>
    </div>
    <section v-if="openTickets.length" class="open">
      <header>
        <h2>{{ t.publish.open(openTickets.length) }}</h2>
        <span class="bulk">
          {{ t.publish.all }}
          <button v-for="version in others" :key="version" type="button" class="button small" @click="all(version)">
            {{ t.publish.move(version) }}
          </button>
          <button type="button" class="button small" @click="all('')">{{ t.publish.drop }}</button>
        </span>
      </header>
      <ul>
        <li v-for="one in openTickets" :key="one.id">
          <span class="reference">{{ one.feature ? `${one.feature} #${one.number}` : `#${one.number}` }}</span>
          <span class="name">{{ one.title }}</span>
          <ZustandWort :state="one.state" />
          <select v-model="moves[one.id]" :aria-label="t.publish.choice(one.title)">
            <option v-for="version in others" :key="version" :value="version">{{ t.publish.move(version) }}</option>
            <option value="">{{ t.publish.drop }}</option>
          </select>
        </li>
      </ul>
    </section>
    <template #actions>
      <button type="button" class="button" @click="close">{{ t.diff.cancel }}</button>
      <button type="submit" class="button primary">{{ t.publish.confirm }}</button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
.file {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.file h2 {
  margin: 0;
  font-family: var(--mono);
  font-size: var(--text-s);
  font-weight: 400;
  overflow-wrap: anywhere;
}

.diff {
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.summary {
  margin-right: auto;
  color: var(--muted);
  font-size: var(--text-m);
}

.shipped {
  margin: 0;
  font-size: var(--text-base);
}

.plain-value {
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.open {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.open header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.open h2 {
  margin: 0;
  font-size: var(--text-base);
}

.bulk {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  color: var(--muted);
  font-size: var(--text-s);
}

.bulk .button {
  min-height: 26px;
  padding: 2px 8px;
  font-size: var(--text-s);
}

.open ul {
  display: flex;
  flex-direction: column;
  max-height: 320px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.open li {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 40px;
  padding: 5px 8px 5px 12px;
  font-size: var(--text-m);
}

.open li + li {
  border-top: 1px solid var(--line);
}

.reference {
  flex: 0 0 176px;
  overflow: hidden;
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.name {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.open select {
  flex: none;
  min-height: 28px;
  padding: 2px 6px;
  font: inherit;
  font-size: var(--text-m);
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}
</style>

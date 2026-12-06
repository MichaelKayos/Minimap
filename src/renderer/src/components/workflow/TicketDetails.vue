<script setup lang="ts">
/**
 * Die Details eines Tickets neben dem Board. Kein modaler Dialog: Explorer und
 * Board bleiben bedienbar, Dateien lassen sich aus dem Explorer hierher ziehen.
 */
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { canMove, canStartSession, closeRefusal, columnFromStage, columnOf, isArchived, isClosed, openBlockers } from '../../../../shared/workflow/board'
import { statusWord as trackerStatus } from '../../../../shared/workflow/markdown'
import { pathProblem, relativePath } from '../../../../shared/workflow/paths'
import { api } from '../../app/api'
import { droppedPath, isFileDrag } from '../../file-drag'
import { useMessages } from '../../i18n'
import { reportError } from '../../report-error'
import { statusClass, statusWord, titleOf } from '../../status'
import { useSessionsStore } from '../../stores/sessions'
import { canOpen, useTerminalsStore } from '../../stores/terminals'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import FileSearch from '../FileSearch.vue'

const workflow = useWorkflowStore()
const sessions = useSessionsStore()
const terminals = useTerminalsStore()
const t = useMessages()
const panel = useTemplateRef('panel')

const ticket = computed(() => workflow.ticket)
const config = computed(() => workflow.config)
const archived = computed(() => !!ticket.value && isArchived(ticket.value))
const sunset = computed(() => !!ticket.value && workflow.isSunset(ticket.value.feature))
/**
 * Geschlossen, archiviert oder im eingestellten Feature: nur lesen.
 * Archivieren und Wiederherstellen gehen trotzdem.
 */
const closed = computed(() => !!ticket.value && (isClosed(ticket.value) || archived.value || sunset.value))
const blockers = computed(() => (ticket.value ? openBlockers(ticket.value, workflow.tickets) : []))
const column = computed(() => (ticket.value && config.value ? columnOf(ticket.value, config.value) : ''))
const columnChoices = computed(() => {
  const current = ticket.value
  const settings = config.value
  if (!current || !settings) return []
  return settings.columns.filter(({ id }) => id === column.value || canMove(current, id, settings))
})
const refusal = computed(() => (ticket.value ? closeRefusal(ticket.value, workflow.tickets) : 'closed'))
const canStart = computed(() => !!ticket.value && !sunset.value && canStartSession(ticket.value, workflow.tickets))
const checkedCount = computed(() => ticket.value?.criteria.filter(({ checked }) => checked).length ?? 0)
const linked = computed(() => (ticket.value?.sessions ?? []).map((id) => ({
  id,
  session: sessions.sessions?.find((session) => session.id === id)
})))
const failedLinks = computed(() => (ticket.value ? workflow.failedLinksOf(ticket.value.path) : []))
const busy = computed(() => !!ticket.value && workflow.isBusy(ticket.value.path))
/** Die Statuszeile ohne das Wort vorn, falls dahinter ein Kommentar steht. */
const statusComment = computed(() => {
  const text = ticket.value?.statusText ?? ''
  return text.replace(/^[`*_]*[\w-]+[`*_]*\s*[—–:-]?\s*/, '')
})

/* Welche Referenzen es als Datei gibt. */
const existing = ref<Record<string, boolean>>({})
let existingRequest = 0
watch(() => ticket.value?.references.join('\n'), async () => {
  const references = ticket.value?.references ?? []
  const mine = ++existingRequest
  if (!references.length) return
  const found = await api.workflow.existing(references).catch((error: unknown) => {
    reportError('Referenzen prüfen', error)
    return {}
  })
  // Eine ältere Antwort überschreibt keine neuere.
  if (mine === existingRequest) existing.value = found
}, { immediate: true })

// Ein anderes Ticket: oben anfangen, Fokus auf die Überschrift.
watch(() => workflow.ticketPath, async (path) => {
  if (!path) return
  await nextTick()
  panel.value?.scrollTo({ top: 0 })
  panel.value?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
}, { immediate: true })

function addReference(path: string): void {
  const current = ticket.value
  if (!current) return
  const relative = relativePath(path)
  if (!relative) {
    return workflow.notify(pathProblem(path) === 'unsupported' ? t.value.workflow.ticket.unsupported : t.value.workflow.ticket.outside, true)
  }
  if (current.references.includes(relative)) return workflow.notify(t.value.workflow.ticket.alreadyLinked)
  void workflow.update(current.path, { kind: 'addReference', path: relative }, t.value.workflow.ticket.linked)
}

function removeReference(path: string): void {
  if (ticket.value) void workflow.update(ticket.value.path, { kind: 'removeReference', path }, t.value.workflow.ticket.unlinked)
}

/* Ziehen aus dem Explorer. */
const dropping = ref(false)
function dragOver(event: DragEvent): void {
  if (!isFileDrag(event.dataTransfer) || closed.value) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
  dropping.value = true
}
function drop(event: DragEvent): void {
  dropping.value = false
  if (!isFileDrag(event.dataTransfer)) return
  event.preventDefault()
  const path = droppedPath(event.dataTransfer)
  if (path === undefined) return workflow.notify(t.value.workflow.ticket.folderNotFile, true)
  addReference(path)
}

/* Datei auswählen: die Dateisuche der App. Pfad eingeben: ein Feld. */
const choosing = ref(false)
function chosen(path: string): void {
  choosing.value = false
  addReference(path)
}
const manualPath = ref('')
function addManual(): void {
  if (!manualPath.value.trim()) return
  addReference(manualPath.value)
  manualPath.value = ''
}

/* Kriterien. */
const newCriterion = ref('')
function addCriterion(): void {
  const label = newCriterion.value.trim()
  if (!label || !ticket.value) return
  void workflow.update(ticket.value.path, { kind: 'addCriterion', label }).then((done) => {
    if (done) newCriterion.value = ''
  })
}

/* Scheitert das Speichern, zeigt das Feld wieder, was in der Datei steht. */
async function setColumn(event: Event): Promise<void> {
  const select = event.target as HTMLSelectElement
  if (ticket.value) await workflow.moveTicket(ticket.value.path, select.value)
  select.value = column.value
}

async function setCriterion(event: Event, index: number, label: string): Promise<void> {
  const box = event.target as HTMLInputElement
  const current = ticket.value
  if (!current) return
  await workflow.update(current.path, { kind: 'criterion', index, label, checked: box.checked })
  box.checked = !!ticket.value?.criteria.find((criterion, at) => at === index && criterion.label === label)?.checked
}

/** Ein offenes Ticket erst nach Rückfrage: Archivieren lässt es von Board und Zählern verschwinden. */
function archive(): void {
  const current = ticket.value
  if (!current) return
  const open = !isClosed(current) && current.status !== 'wontfix'
  if (open && !window.confirm(t.value.workflow.ticket.archiveConfirm(`#${current.number}`))) return
  void workflow.archiveTicket(current.path)
}

function resolve(): void {
  const current = ticket.value
  if (current) void workflow.update(current.path, { kind: 'resolve' }, t.value.workflow.ticket.resolved(`#${current.number}`))
}

function keydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented || choosing.value) return
  if (document.querySelector('dialog:modal')) return
  event.preventDefault()
  workflow.closeTicket()
  void nextTick(() => document.querySelector<HTMLElement>('.card-title[aria-current], #board-title')?.focus())
}
</script>

<template>
  <aside v-if="ticket" class="ticket-details" :aria-label="t.workflow.ticket.label" @keydown="keydown">
    <header>
      <div class="heading">
        <span class="meta">{{ workflow.feature?.title }} · {{ workflow.typeName(ticket.type) }}</span>
        <h2 tabindex="-1">#{{ ticket.number }} · {{ ticket.title }}</h2>
      </div>
      <button type="button" class="icon-button" :aria-label="t.workflow.ticket.close" :title="t.workflow.ticket.close" @click="workflow.closeTicket()">
        <AppIcon name="close" />
      </button>
    </header>
    <nav class="tabs" :aria-label="t.workflow.ticket.view">
      <button type="button" :aria-pressed="workflow.tab === 'overview'" @click="workflow.tab = 'overview'">{{ t.workflow.ticket.overview }}</button>
      <button type="button" :aria-pressed="workflow.tab === 'markdown'" @click="workflow.tab = 'markdown'">{{ t.workflow.ticket.markdown }}</button>
    </nav>

    <div v-if="workflow.ticketNotice || workflow.conflict" class="ticket-notice" :class="{ error: workflow.ticketNotice?.error }" role="status">
      <p v-if="workflow.ticketNotice">{{ workflow.ticketNotice.text }}</p>
      <div v-if="workflow.conflict?.path === ticket.path" class="notice-actions">
        <button type="button" class="button" :disabled="busy" @click="workflow.reapply()">{{ t.workflow.ticket.reapply }}</button>
        <button type="button" class="button quiet" @click="workflow.discardConflict()">{{ t.workflow.ticket.discard }}</button>
      </div>
    </div>
    <div v-for="link in failedLinks" :key="link.sessionId" class="ticket-notice error" role="status">
      <p>{{ t.workflow.ticket.linkFailed }}</p>
      <button type="button" class="button" @click="workflow.retryLink(link.sessionId)">{{ t.workflow.ticket.retryLink }}</button>
    </div>

    <div ref="panel" class="panel-body">
      <template v-if="workflow.tab === 'overview'">
        <p v-if="ticket.description" class="lead">{{ ticket.description }}</p>
        <dl class="fields">
          <div>
            <dt><label for="ticket-column">{{ t.workflow.ticket.column }}</label></dt>
            <dd>
              <span v-if="archived">{{ t.workflow.ticket.archivedNotice(trackerStatus(ticket.archivedFrom)) }}</span>
              <span v-else-if="closed">{{ workflow.columnTitle(column) }}</span>
              <select v-else id="ticket-column" :value="column" :disabled="busy" @change="setColumn">
                <option v-for="choice in columnChoices" :key="choice.id" :value="choice.id">{{ choice.title }}</option>
              </select>
              <small v-if="!archived">{{ config && columnFromStage(ticket, config) ? t.workflow.ticket.fromStage : t.workflow.ticket.fromStatus }}</small>
            </dd>
          </div>
          <div>
            <dt>{{ t.workflow.ticket.status }}</dt>
            <dd>
              <code>{{ ticket.status || t.workflow.ticket.noStatus }}</code>
              <small v-if="statusComment">{{ statusComment }}</small>
            </dd>
          </div>
        </dl>

        <div v-if="blockers.length && !closed" class="blockers">
          <strong>{{ t.workflow.ticket.blockedBy }}</strong>
          <ul>
            <li v-for="blocker in blockers" :key="blocker.number">
              <button v-if="blocker.ticket" type="button" class="text-button" @click="workflow.openTicket(blocker.ticket.path)">
                #{{ blocker.number }} {{ blocker.ticket.title }}
              </button>
              <span v-else>{{ t.workflow.ticket.missingTicket(blocker.number) }}</span>
            </li>
          </ul>
        </div>

        <section class="section" aria-labelledby="ticket-references">
          <div class="section-head">
            <h3 id="ticket-references">{{ t.workflow.ticket.references }}</h3>
            <small>{{ t.workflow.ticket.referenceCount(ticket.references.length) }}</small>
          </div>
          <div
            v-if="!closed"
            class="dropzone"
            :class="{ active: dropping, armed: terminals.dragging === 'file' }"
            @dragenter="dragOver"
            @dragover="dragOver"
            @dragleave="dropping = false"
            @drop="drop"
          >
            <AppIcon name="link" /> {{ dropping ? t.workflow.ticket.dropNow : t.workflow.ticket.dropHere }}
          </div>
          <ul v-if="ticket.references.length" class="references">
            <li v-for="path in ticket.references" :key="path" :class="{ missing: existing[path] === false }">
              <button type="button" class="text-button reference" :title="t.workflow.ticket.openReference(path)" @click="terminals.showFile(path)">
                <AppIcon name="file" /> <span class="mono">{{ path }}</span>
                <small v-if="existing[path] === false" class="missing-tag">{{ t.workflow.ticket.missingFile }}</small>
              </button>
              <button
                v-if="!closed"
                type="button"
                class="icon-button"
                :aria-label="t.workflow.ticket.removeReference(path)"
                :title="t.workflow.ticket.removeReference(path)"
                :disabled="busy"
                @click="removeReference(path)"
              >
                <AppIcon name="close" />
              </button>
            </li>
          </ul>
          <div v-if="!closed" class="reference-controls">
            <button type="button" class="button" @click="choosing = true"><AppIcon name="file" /> {{ t.workflow.ticket.chooseFile }}</button>
            <form class="manual" @submit.prevent="addManual">
              <label class="visually-hidden" for="ticket-reference-path">{{ t.workflow.ticket.pathLabel }}</label>
              <input id="ticket-reference-path" v-model="manualPath" type="text" spellcheck="false" maxlength="4096" :placeholder="t.workflow.ticket.enterPath" />
              <button type="submit" class="button" :disabled="!manualPath.trim() || busy"><AppIcon name="plus" /> {{ t.workflow.ticket.add }}</button>
            </form>
          </div>
        </section>

        <section class="section" aria-labelledby="ticket-criteria">
          <div class="section-head">
            <h3 id="ticket-criteria">{{ t.workflow.ticket.criteria }}</h3>
            <small v-if="ticket.criteria.length">{{ t.workflow.ticket.criteriaCount(checkedCount, ticket.criteria.length) }}</small>
          </div>
          <ul class="criteria">
            <li v-for="(criterion, index) in ticket.criteria" :key="`${index}:${criterion.label}`">
              <label>
                <input
                  type="checkbox"
                  :checked="criterion.checked"
                  :disabled="closed || busy"
                  @change="setCriterion($event, index, criterion.label)"
                />
                <span>{{ criterion.label }}</span>
              </label>
              <button
                v-if="!closed"
                type="button"
                class="icon-button"
                :aria-label="t.workflow.ticket.removeCriterion(criterion.label)"
                :title="t.workflow.ticket.removeCriterion(criterion.label)"
                :disabled="busy"
                @click="workflow.update(ticket.path, { kind: 'removeCriterion', index, label: criterion.label })"
              >
                <AppIcon name="close" />
              </button>
            </li>
          </ul>
          <form v-if="!closed" class="manual" @submit.prevent="addCriterion">
            <label class="visually-hidden" for="ticket-new-criterion">{{ t.workflow.ticket.newCriterion }}</label>
            <input id="ticket-new-criterion" v-model="newCriterion" type="text" maxlength="500" :placeholder="t.workflow.ticket.newCriterion" />
            <button type="submit" class="button" :disabled="!newCriterion.trim() || busy"><AppIcon name="plus" /> {{ t.workflow.ticket.addCriterion }}</button>
          </form>
        </section>

        <section class="section" aria-labelledby="ticket-sessions">
          <h3 id="ticket-sessions">{{ t.workflow.ticket.sessions }}</h3>
          <p v-if="!linked.length" class="muted">{{ t.workflow.ticket.noSessions }}</p>
          <ul v-else class="sessions">
            <li v-for="{ id, session } in linked" :key="id">
              <button v-if="session" type="button" class="text-button" :disabled="!canOpen(session)" @click="terminals.openSession(session)">
                <AppIcon name="terminal" /> {{ titleOf(session) }}
              </button>
              <span v-else class="muted">{{ t.workflow.ticket.unknownSession(id) }}</span>
              <span v-if="session?.status" class="session-state" :class="statusClass(session.status)">
                <span class="status-dot"></span> {{ statusWord(session.status) }}
              </span>
            </li>
          </ul>
        </section>
      </template>
      <div v-else class="markdown">
        <p class="mono path">{{ ticket.path }}</p>
        <pre>{{ ticket.markdown }}</pre>
      </div>
    </div>

    <footer>
      <button v-if="archived" type="button" class="button" :disabled="busy" @click="workflow.restoreTicket(ticket.path)">
        <AppIcon name="history" /> {{ t.workflow.ticket.restore }}
      </button>
      <button v-else type="button" class="button quiet archive-action" :disabled="busy" @click="archive">
        <AppIcon name="archive" /> {{ t.workflow.ticket.archive }}
      </button>
      <span v-if="!closed && refusal" class="muted hint">{{ t.workflow.ticket.resolveHint[refusal] }}</span>
      <button v-if="!closed" type="button" class="button" :disabled="!!refusal || busy" @click="resolve">
        <AppIcon name="check" /> {{ t.workflow.ticket.resolve }}
      </button>
      <button v-if="canStart" type="button" class="button primary" @click="workflow.startSession(ticket.path)">
        <AppIcon name="play" /> {{ t.workflow.ticket.startSession }}
      </button>
    </footer>
    <FileSearch v-if="choosing" @close="choosing = false" @open="chosen" />
  </aside>
  <aside v-else-if="workflow.ticketPath" class="ticket-details" :aria-label="t.workflow.ticket.label">
    <header>
      <p class="muted">{{ t.workflow.ticket.gone }}</p>
      <button type="button" class="icon-button" :aria-label="t.workflow.ticket.close" @click="workflow.closeTicket()">
        <AppIcon name="close" />
      </button>
    </header>
  </aside>
</template>

<style scoped>
.ticket-details {
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  background: var(--surface);
  border-left: 1px solid var(--line);
}

header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 16px 8px;
}

.heading {
  min-width: 0;
}

.meta {
  color: var(--muted);
  font-size: var(--text-s);
}

h2 {
  margin: 2px 0 0;
  font-size: var(--text-l);
  overflow-wrap: anywhere;
}

h3 {
  margin: 0;
  font-size: var(--text-m);
}

.tabs {
  display: flex;
  gap: 4px;
  padding: 0 16px 8px;
  border-bottom: 1px solid var(--line);
}

.tabs button {
  padding: 4px 10px;
  font: inherit;
  color: var(--muted);
  background: none;
  border: 1px solid transparent;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.tabs button[aria-pressed='true'] {
  color: var(--text);
  background: var(--selected);
  border-color: var(--line);
}

.ticket-notice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 10px 16px 0;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}

.ticket-notice p {
  margin: 0;
  flex: 1 1 200px;
}

.ticket-notice.error {
  border-color: var(--amber-line, var(--amber));
  background: var(--amber-bg, transparent);
}

.notice-actions {
  display: flex;
  gap: 6px;
}

.panel-body {
  flex: 1;
  min-height: 0;
  padding: 12px 16px;
  overflow: auto;
}

.lead {
  margin: 0 0 12px;
  overflow-wrap: anywhere;
}

.fields {
  display: grid;
  gap: 10px;
  margin: 0 0 12px;
}

.fields dt {
  color: var(--muted);
  font-size: var(--text-s);
}

.fields dd {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin: 2px 0 0;
}

.fields small,
.muted {
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.blockers {
  margin-bottom: 12px;
  padding: 8px 10px;
  border: 1px solid var(--amber-line, var(--amber));
  border-radius: var(--radius-s);
}

.blockers ul {
  margin: 4px 0 0;
  padding-left: 18px;
}

.section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 0;
  border-top: 1px solid var(--line);
}

.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.section-head small {
  color: var(--muted);
}

.dropzone {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px;
  color: var(--muted);
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-s);
}

.dropzone.armed {
  color: var(--text);
  border-color: var(--line-accent);
}

.dropzone.active {
  color: var(--text);
  border-color: var(--accent);
  background: var(--hover);
}

.references,
.criteria,
.sessions {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.references li,
.criteria li,
.sessions li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}

.reference {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  text-align: left;
}

.mono {
  font-family: var(--mono);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.missing .mono {
  text-decoration: line-through;
  color: var(--muted);
}

.missing-tag {
  color: var(--amber);
}

.criteria label {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.criteria input {
  margin-top: 3px;
}

.reference-controls {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.manual {
  display: flex;
  gap: 6px;
}

.manual input {
  flex: 1;
  min-width: 0;
}

.session-state {
  display: flex;
  align-items: center;
  gap: 5px;
  color: var(--muted);
  font-size: var(--text-s);
}

.session-state .status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--status-color, var(--muted));
}

.markdown pre {
  margin: 6px 0 0;
  padding: 10px;
  font-family: var(--mono);
  font-size: var(--text-s);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  background: var(--inset);
  border-radius: var(--radius-s);
}

.path {
  margin: 0;
  color: var(--muted);
}

/* Die Session-Aktion bleibt auch bei langen Tickets erreichbar. */
/* Seltener und folgenreicher als Schließen und Starten: abgesetzt links. */
.archive-action {
  margin-inline-end: auto;
}

footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 10px 16px;
  border-top: 1px solid var(--line);
}

.hint {
  flex: 1 1 160px;
}
</style>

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
/** Nur zur Anzeige: Anteil geprüfter Kriterien für den Balken. */
const progress = computed(() => {
  const all = ticket.value?.criteria.length ?? 0
  return all ? Math.round((checkedCount.value / all) * 100) : 0
})
/** Nur zur Anzeige: warum das Ticket nur zu lesen ist. */
const readOnlyReason = computed<'archived' | 'sunset' | 'closed' | undefined>(() => {
  if (archived.value) return 'archived'
  if (sunset.value) return 'sunset'
  return closed.value ? 'closed' : undefined
})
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
    <header class="head">
      <div class="heading">
        <p class="meta">
          <span class="feature-name">{{ workflow.feature?.title }}</span>
          <span class="kind" :class="{ bug: ticket.type === 'bug' }">{{ workflow.typeName(ticket.type) }}</span>
        </p>
        <h2 tabindex="-1"><span class="number">#{{ ticket.number }} ·</span> {{ ticket.title }}</h2>
      </div>
      <button type="button" class="icon-button close" :aria-label="t.workflow.ticket.close" :title="t.workflow.ticket.close" @click="workflow.closeTicket()">
        <AppIcon name="close" />
      </button>
    </header>

    <p v-if="readOnlyReason" class="read-only">
      <AppIcon name="lock" />
      <span><strong>{{ t.workflow.ticketDetails.readOnly }}</strong> {{ t.workflow.ticketDetails.readOnlyReason[readOnlyReason] }}</span>
    </p>

    <nav class="tabs" :aria-label="t.workflow.ticket.view">
      <div class="segmented">
        <button type="button" :aria-pressed="workflow.tab === 'overview'" @click="workflow.tab = 'overview'">{{ t.workflow.ticket.overview }}</button>
        <button type="button" :aria-pressed="workflow.tab === 'markdown'" @click="workflow.tab = 'markdown'">{{ t.workflow.ticket.markdown }}</button>
      </div>
    </nav>

    <div v-if="workflow.ticketNotice || workflow.conflict || failedLinks.length" class="notices">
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
    </div>

    <div ref="panel" class="panel-body">
      <template v-if="workflow.tab === 'overview'">
        <p v-if="ticket.description" class="lead">{{ ticket.description }}</p>
        <dl class="fields">
          <div>
            <dt><label for="ticket-column">{{ t.workflow.ticket.column }}</label></dt>
            <dd>
              <span v-if="archived" class="value">{{ t.workflow.ticket.archivedNotice(trackerStatus(ticket.archivedFrom)) }}</span>
              <span v-else-if="closed" class="value">{{ workflow.columnTitle(column) }}</span>
              <select v-else id="ticket-column" :value="column" :disabled="busy" @change="setColumn">
                <option v-for="choice in columnChoices" :key="choice.id" :value="choice.id">{{ choice.title }}</option>
              </select>
              <small v-if="!archived">{{ config && columnFromStage(ticket, config) ? t.workflow.ticket.fromStage : t.workflow.ticket.fromStatus }}</small>
            </dd>
          </div>
          <div>
            <dt>{{ t.workflow.ticket.status }}</dt>
            <dd>
              <code class="status-word">{{ ticket.status || t.workflow.ticket.noStatus }}</code>
              <small v-if="statusComment">{{ statusComment }}</small>
            </dd>
          </div>
        </dl>

        <div v-if="blockers.length && !closed" class="blockers">
          <p class="blockers-title"><AppIcon name="lock" /> <strong>{{ t.workflow.ticket.blockedBy }}</strong></p>
          <ul>
            <li v-for="blocker in blockers" :key="blocker.number">
              <button v-if="blocker.ticket" type="button" class="text-button" @click="workflow.openTicket(blocker.ticket.path)">
                #{{ blocker.number }} {{ blocker.ticket.title }}
              </button>
              <span v-else>{{ t.workflow.ticket.missingTicket(blocker.number) }}</span>
            </li>
          </ul>
        </div>

        <section class="section" aria-labelledby="ticket-criteria">
          <div class="section-head">
            <h3 id="ticket-criteria">{{ t.workflow.ticket.criteria }}</h3>
            <small v-if="ticket.criteria.length" class="count" :class="{ complete: progress === 100 }">
              {{ t.workflow.ticket.criteriaCount(checkedCount, ticket.criteria.length) }}
            </small>
          </div>
          <div v-if="ticket.criteria.length" class="progress" :class="{ complete: progress === 100 }" aria-hidden="true">
            <span :style="{ width: `${progress}%` }"></span>
          </div>
          <ul class="criteria">
            <li v-for="(criterion, index) in ticket.criteria" :key="`${index}:${criterion.label}`" :class="{ done: criterion.checked }">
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
                class="icon-button row-action"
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

        <section class="section" aria-labelledby="ticket-references">
          <div class="section-head">
            <h3 id="ticket-references">{{ t.workflow.ticket.references }}</h3>
            <small class="count">{{ t.workflow.ticket.referenceCount(ticket.references.length) }}</small>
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
                class="icon-button row-action"
                :aria-label="t.workflow.ticket.removeReference(path)"
                :title="t.workflow.ticket.removeReference(path)"
                :disabled="busy"
                @click="removeReference(path)"
              >
                <AppIcon name="close" />
              </button>
            </li>
          </ul>
          <div
            v-if="!closed"
            class="dropzone"
            :class="{ active: dropping, armed: terminals.dragging === 'file' }"
            @dragenter="dragOver"
            @dragover="dragOver"
            @dragleave="dropping = false"
            @drop="drop"
          >
            <AppIcon name="link" /> <span>{{ dropping ? t.workflow.ticket.dropNow : t.workflow.ticket.dropHere }}</span>
          </div>
          <div v-if="!closed" class="reference-controls">
            <button type="button" class="button" @click="choosing = true"><AppIcon name="file" /> {{ t.workflow.ticket.chooseFile }}</button>
            <form class="manual" @submit.prevent="addManual">
              <label class="visually-hidden" for="ticket-reference-path">{{ t.workflow.ticket.pathLabel }}</label>
              <input id="ticket-reference-path" v-model="manualPath" type="text" spellcheck="false" maxlength="4096" :placeholder="t.workflow.ticket.enterPath" />
              <button type="submit" class="button" :disabled="!manualPath.trim() || busy"><AppIcon name="plus" /> {{ t.workflow.ticket.add }}</button>
            </form>
          </div>
        </section>

        <section class="section" aria-labelledby="ticket-sessions">
          <div class="section-head">
            <h3 id="ticket-sessions">{{ t.workflow.ticket.sessions }}</h3>
          </div>
          <p v-if="!linked.length" class="empty">{{ t.workflow.ticket.noSessions }}</p>
          <ul v-else class="sessions">
            <li v-for="{ id, session } in linked" :key="id">
              <button v-if="session" type="button" class="text-button session" :disabled="!canOpen(session)" @click="terminals.openSession(session)">
                <AppIcon name="terminal" /> <span>{{ titleOf(session) }}</span>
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
        <p class="path"><AppIcon name="file" /> <span class="mono">{{ ticket.path }}</span></p>
        <pre>{{ ticket.markdown }}</pre>
      </div>
    </div>

    <footer>
      <p v-if="!closed && refusal" class="hint">{{ t.workflow.ticket.resolveHint[refusal] }}</p>
      <button v-if="archived" type="button" class="button" :disabled="busy" @click="workflow.restoreTicket(ticket.path)">
        <AppIcon name="history" /> {{ t.workflow.ticket.restore }}
      </button>
      <button v-else type="button" class="button quiet archive-action" :disabled="busy" @click="archive">
        <AppIcon name="archive" /> {{ t.workflow.ticket.archive }}
      </button>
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
    <header class="head gone">
      <p class="muted">{{ t.workflow.ticket.gone }}</p>
      <button type="button" class="icon-button close" :aria-label="t.workflow.ticket.close" @click="workflow.closeTicket()">
        <AppIcon name="close" />
      </button>
    </header>
  </aside>
</template>

<style scoped>
/* Ruhig und dicht: eine Fläche, klare Abschnitte, Aktionen unten fest. */
.ticket-details {
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
  background: var(--surface);
  border-left: 1px solid var(--line);
}

/* Kopf: Feature und Typ klein darüber, Nummer und Titel als Überschrift. */
.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 16px 12px;
}

.head.gone {
  align-items: center;
}

.heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
}

.feature-name {
  min-width: 0;
  overflow-wrap: anywhere;
}

.kind {
  padding: 0 6px;
  color: var(--muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-round);
  white-space: nowrap;
}

.kind.bug {
  color: var(--red);
  background: var(--red-bg);
  border-color: var(--red-line);
}

h2 {
  margin: 0;
  font-size: var(--text-l);
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.number {
  color: var(--muted);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.close {
  margin: -4px -4px 0 0;
}

/* Nur lesen: ein ruhiger Hinweis, kein Fehler. */
.read-only {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 16px 12px;
  padding: 8px 12px;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow-wrap: anywhere;
}

.read-only .ui-icon {
  margin-top: 1px;
}

.read-only strong {
  color: var(--text);
  font-weight: 600;
}

/* Übersicht und Markdown als Segmente, wie Board und Liste im Kopf des Boards. */
.tabs {
  padding: 0 16px 12px;
  border-bottom: 1px solid var(--line);
}

.segmented {
  display: inline-flex;
  max-width: 100%;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow: hidden;
}

.segmented button {
  min-height: 28px;
  padding: 4px 12px;
  font: inherit;
  font-size: var(--text-m);
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
  outline-offset: -2px;
}

.segmented button + button {
  border-left: 1px solid var(--line);
}

.segmented button:hover {
  color: var(--text);
  background: var(--hover);
}

.segmented button[aria-pressed='true'] {
  color: var(--text);
  background: var(--selected);
}

/* Hinweise: neutral für Erfolg, bernstein für Fehler und Rückfragen. */
.notices {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px 0;
}

.ticket-notice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 8px 12px;
  font-size: var(--text-m);
  line-height: 1.5;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.ticket-notice p {
  flex: 1 1 200px;
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
}

.ticket-notice.error {
  background: var(--amber-bg);
  border-color: var(--amber-line);
}

.notice-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.ticket-notice .button {
  min-height: 28px;
  padding: 4px 12px;
}

.panel-body {
  flex: 1;
  min-height: 0;
  padding: 16px;
  overflow: auto;
  scrollbar-gutter: stable;
}

.lead {
  margin: 0 0 16px;
  line-height: 1.5;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

/* Eigenschaften: Name links, Wert rechts, in einer eingelassenen Fläche. */
.fields {
  display: grid;
  grid-template-columns: minmax(96px, max-content) minmax(0, 1fr);
  align-items: baseline;
  gap: 12px 16px;
  margin: 0 0 16px;
  padding: 12px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.fields > div {
  display: contents;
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
  min-width: 0;
  margin: 0;
}

.fields select {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 100%;
}

.fields .value {
  overflow-wrap: anywhere;
}

.fields small,
.muted,
.empty {
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.empty {
  margin: 0;
}

.status-word {
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  max-width: 100%;
  box-sizing: border-box;
  padding: 0 6px;
  font-family: var(--mono);
  font-size: var(--text-s);
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  overflow-wrap: anywhere;
}

.blockers {
  margin: 0 0 16px;
  padding: 8px 12px;
  background: var(--amber-bg);
  border: 1px solid var(--amber-line);
  border-radius: var(--radius-m);
}

.blockers-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  color: var(--amber);
}

.blockers-title strong {
  font-weight: 600;
}

.blockers ul {
  margin: 4px 0 0;
  padding-left: 24px;
}

.blockers li {
  overflow-wrap: anywhere;
}

/* Abschnitte: Linie oben, Kopf mit Zähler rechts. */
.section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 16px 0;
  border-top: 1px solid var(--line);
}

.section:last-child {
  padding-bottom: 0;
}

.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

h3 {
  margin: 0;
  font-size: var(--text-m);
  font-weight: 600;
}

.count {
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.count.complete {
  color: var(--green);
}

.progress {
  height: 4px;
  overflow: hidden;
  background: var(--line);
  border-radius: var(--radius-round);
}

.progress span {
  display: block;
  height: 100%;
  background: var(--accent);
  border-radius: inherit;
  transition: width 0.2s ease;
}

.progress.complete span {
  background: var(--green);
}

@media (prefers-reduced-motion: reduce) {
  .progress span {
    transition: none;
  }
}

/* Zeilen: Kriterien, Dateien, Sessions. Hover hebt die ganze Zeile. */
.references,
.criteria,
.sessions {
  display: flex;
  flex-direction: column;
  gap: 0;
  margin: 0 -6px;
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
  min-height: 32px;
  padding: 0 6px;
  border-radius: var(--radius-s);
}

.references li:hover,
.references li:focus-within,
.criteria li:hover,
.criteria li:focus-within,
.sessions li:hover,
.sessions li:focus-within {
  background: var(--hover);
}

li > .row-action {
  color: var(--hidden);
}

li:hover > .row-action,
li:focus-within > .row-action {
  color: var(--muted);
}

li > .row-action:hover:not(:disabled) {
  color: var(--text);
  background: var(--line);
}

.criteria label {
  display: flex;
  flex: 1;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  padding: 6px 0;
  line-height: 20px;
  overflow-wrap: anywhere;
  cursor: pointer;
}

.criteria input {
  flex: none;
  width: 14px;
  height: 14px;
  margin: 4px 0 0;
  cursor: pointer;
}

.criteria input:disabled,
.criteria input:disabled + span {
  cursor: default;
}

.criteria .done label span {
  color: var(--muted);
}

.references .reference,
.sessions .session {
  flex: 1;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  padding: 6px 0;
  line-height: 20px;
}

.references .reference .ui-icon,
.sessions .session .ui-icon {
  margin-top: 2px;
  color: var(--muted);
}

.sessions .session span {
  min-width: 0;
  overflow-wrap: anywhere;
}

.sessions .session:disabled {
  color: var(--muted);
  cursor: default;
}

.mono {
  min-width: 0;
  font-family: var(--mono);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.missing .mono {
  color: var(--muted);
  text-decoration: line-through;
}

.missing-tag {
  flex: none;
  padding: 0 6px;
  color: var(--amber);
  font-size: var(--text-s);
  line-height: 18px;
  background: var(--amber-bg);
  border: 1px solid var(--amber-line);
  border-radius: var(--radius-round);
}

/* Ablage für Dateien aus dem Explorer: gestrichelt, beim Ziehen betont. */
.dropzone {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 48px;
  box-sizing: border-box;
  padding: 12px;
  color: var(--muted);
  font-size: var(--text-m);
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-m);
  transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease;
}

/* Kinder nehmen keine Maus an: kein Flackern von dragleave über Icon und Text. */
.dropzone > * {
  pointer-events: none;
}

.dropzone.armed {
  color: var(--text);
  background: var(--accent-bg);
  border-color: var(--line-accent);
}

.dropzone.active {
  color: var(--text);
  background: var(--selected);
  border-style: solid;
  border-color: var(--accent);
}

@media (prefers-reduced-motion: reduce) {
  .dropzone {
    transition: none;
  }
}

.reference-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.reference-controls .manual {
  flex: 1 1 240px;
}

.manual {
  display: flex;
  gap: 8px;
  min-width: 0;
}

.manual input {
  flex: 1;
  min-width: 0;
}

.session-state {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  box-sizing: border-box;
  padding: 0 8px;
  color: var(--muted);
  font-size: var(--text-s);
  border: 1px solid var(--line);
  border-radius: var(--radius-round);
}

.session-state .status-dot {
  width: 8px;
  height: 8px;
  border-radius: var(--radius-round);
  background: var(--status-color, var(--muted));
}

/* Markdown: der Pfad als Zeile darüber, der Text gut lesbar umbrochen. */
.markdown .path {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0 0 8px;
  color: var(--muted);
}

.markdown .path .ui-icon {
  margin-top: 1px;
}

.markdown pre {
  margin: 0;
  padding: 12px 16px;
  font-family: var(--mono);
  font-size: var(--text-s);
  line-height: 1.6;
  color: var(--text);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  tab-size: 2;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

/* Aktionen unten fest: der Grund fürs Sperren als eigene Zeile darüber. */
footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line);
}

.hint {
  flex: 1 0 100%;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
  overflow-wrap: anywhere;
}

/* Seltener und folgenreicher als Schließen und Starten: abgesetzt links. */
.archive-action {
  margin-inline-end: auto;
}

/* Sehr schmal über dem Board: die Knöpfe teilen sich die Breite. */
@container workflow (max-width: 480px) {
  footer .button {
    flex: 1 1 auto;
  }

  .archive-action {
    margin-inline-end: 0;
  }
}
</style>

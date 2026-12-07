<script setup lang="ts">
/**
 * Die Details eines Tickets neben dem Board. Kein modaler Dialog: Explorer und
 * Board bleiben bedienbar, Dateien lassen sich aus dem Explorer hierher ziehen.
 *
 * Aufgebaut als Entscheidung, nicht als Liste von Eigenschaften: oben Spalte,
 * Status, Blocker und verknüpfte Sessions; dann der Auftrag (bei einem Bug
 * dessen Abschnitte), die Abnahmekriterien, die Dateien und eingeklappt die
 * Kommentare. Unten eine Zeile Aktionen mit dem, was sie bewirken.
 */
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { blockerLabel, canMove, closeRefusal, columnFromStage, columnOf, inTriage, isArchived, isClosed, openBlockers } from '../../../../shared/workflow/board'
import type { Criterion } from '../../../../shared/workflow/model'
import { statusLineWord as trackerStatus } from '../../../../shared/workflow/markdown'
import { ticketEntry } from '../../../../shared/workflow/templates'
import { api } from '../../app/api'
import { useMessages } from '../../i18n'
import { shortcutsFor } from '../../shortcuts'
import { statusClass, statusHint, sessionStatusWord, titleOf } from '../../status'
import { useSessionsStore } from '../../stores/sessions'
import { canOpen, useTerminalsStore } from '../../stores/terminals'
import { useWorkflowStore } from '../../stores/workflow'
import { commentItems } from '../../workflow-notices'
import AppIcon from '../AppIcon.vue'
import TicketBrief from './TicketBrief.vue'
import TicketConfirmDialog from './TicketConfirmDialog.vue'
import TicketNotices from './TicketNotices.vue'
import TicketReferences from './TicketReferences.vue'
import TicketStatusMenu from './TicketStatusMenu.vue'
import TemplateSplitButton from './TemplateSplitButton.vue'

const workflow = useWorkflowStore()
const sessions = useSessionsStore()
const terminals = useTerminalsStore()
const t = useMessages()
const shortcut = shortcutsFor(api.host)
const panel = useTemplateRef('panel')
const heading = useTemplateRef('heading')

const ticket = computed(() => workflow.ticket)
const config = computed(() => workflow.config)
const archived = computed(() => !!ticket.value && isArchived(ticket.value))
const sunset = computed(() => !!ticket.value && workflow.isSunset(ticket.value.feature))
/**
 * Geschlossen, archiviert oder im eingestellten Feature: nur lesen.
 * Archivieren und Wiederherstellen gehen trotzdem, Wieder öffnen bei geschlossenen.
 */
const closed = computed(() => !!ticket.value && (isClosed(ticket.value) || archived.value || sunset.value))
/** Geschlossen, aber nicht archiviert und das Feature läuft noch: „Wieder öffnen“. */
const reopenable = computed(() => !!ticket.value && isClosed(ticket.value) && !archived.value && !sunset.value)
const blockers = computed(() => (ticket.value ? openBlockers(ticket.value, workflow.tickets) : []))
const column = computed(() => (ticket.value && config.value ? columnOf(ticket.value, config.value) : ''))
const columnChoices = computed(() => {
  const current = ticket.value
  const settings = config.value
  if (!current || !settings) return []
  return settings.columns.filter(({ id }) => id === column.value || canMove(current, id, settings))
})
/** Ungeklärt oder wartet auf Angaben: Die Spalte folgt dem Status, verschoben wird über das Status-Menü (workflow-board/44). */
const columnByStatus = computed(() => !!ticket.value && inTriage(ticket.value))
const refusal = computed(() => (ticket.value ? closeRefusal(ticket.value, workflow.tickets) : 'closed'))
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
const busy = computed(() => !!ticket.value && workflow.isBusy(ticket.value.path))
/** Die Statuszeile ohne das Wort vorn, falls dahinter ein Kommentar steht. */
const statusComment = computed(() => {
  const text = ticket.value?.statusText ?? ''
  return text.replace(/^[`*_]*[\w-]+[`*_]*\s*[—–:-]?\s*/, '')
})
const comments = computed(() => commentItems(ticket.value?.comments ?? ''))

/* Der nächste Schritt: eine Session öffnen, die dich braucht oder läuft, sonst die nächste starten. */
const next = computed(() => (ticket.value && !closed.value ? workflow.nextStart(ticket.value) : undefined))
const openFirst = computed(() => {
  const found = next.value?.preferOpen ? next.value.session : undefined
  const session = found && sessions.sessions?.find(({ id }) => id === found.id)
  return session && canOpen(session) ? session : undefined
})
/* Der Start mit der Standard-Vorlage der Karte (session-templates/05); der Pfeil daneben wählt eine andere. */
const entry = computed(() => (ticket.value ? ticketEntry(ticket.value) : 'ticket'))
const template = computed(() => workflow.defaultTemplate(entry.value))
/** Eine Zeile über den Aktionen: was der Hauptknopf bewirkt oder warum er nicht geht. */
const footerHint = computed(() => {
  const current = ticket.value
  if (!current) return ''
  if (reopenable.value) return t.value.workflow.reopen.hint(trackerStatus(current.resolvedFrom))
  const step = next.value
  if (!step) return ''
  if (openFirst.value) return t.value.workflow.ticketDetails.openHint[openFirst.value.status ?? ''] ?? ''
  if (!step.canStart) return step.reason ? t.value.workflow.startRefusal[step.reason] : ''
  if (!refusal.value) return t.value.workflow.ticketDetails.closeHint
  const target = template.value && workflow.moveOf(current, template.value)
  return t.value.workflow.ticketDetails.startHint(target ? workflow.columnTitle(target) : undefined)
})

/** `withOptions`: Alt+Klick auf den Start, in den Dialog „Neue Session“ (session-templates/11). */
function primary(withOptions = false): void {
  const current = ticket.value
  if (!current || busy.value) return
  if (openFirst.value) void terminals.openSession(openFirst.value)
  // Läuft schon eine Session, fragt der Start erst nach (session-templates/11).
  else if (next.value?.canStart) workflow.requestStart(current.path, withOptions)
}

/* „Speichert …“ erst, wenn das Schreiben länger dauert: Kurze Schreibvorgänge flackern sonst. */
const showSaving = ref(false)
let savingTimer: ReturnType<typeof setTimeout> | undefined
watch(busy, (now) => {
  clearTimeout(savingTimer)
  if (!now) showSaving.value = false
  else savingTimer = setTimeout(() => (showSaving.value = true), 300)
})
onBeforeUnmount(() => clearTimeout(savingTimer))

/* Kriterien. */
const newCriterion = ref('')
function addCriterion(): void {
  const label = newCriterion.value.trim()
  if (!label || !ticket.value) return
  void workflow.update(ticket.value.path, { kind: 'addCriterion', label }).then((done) => {
    if (done) newCriterion.value = ''
  })
}

/** Entfernen schreibt sofort; „Rückgängig“ fügt das Kriterium wieder an, mit seinem Haken. */
function removeCriterion(index: number, criterion: Criterion): void {
  const current = ticket.value
  if (!current) return
  const path = current.path
  const { label, checked } = criterion
  void workflow.update(path, { kind: 'removeCriterion', index, label }, {
    text: t.value.workflow.ticketDetails.removedCriterion(label),
    error: false,
    action: {
      kind: 'undoRemove',
      label: t.value.workflow.undo.action,
      run: () => {
        workflow.dismissNotice()
        void workflow.update(path, { kind: 'addCriterion', label }).then((done) => {
          const at = workflow.tickets.find((one) => one.path === path)?.criteria.findLastIndex((one) => one.label === label) ?? -1
          if (done && checked && at >= 0) void workflow.update(path, { kind: 'criterion', index: at, label, checked: true })
        })
      }
    }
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

/* Rückfragen im App-Dialog: Schließen immer, Archivieren bei einem offenen Ticket. */
const confirming = ref<'resolve' | 'archive'>()
let opener: HTMLElement | undefined
function ask(kind: 'resolve' | 'archive'): void {
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
  confirming.value = kind
}
function closeQuestion(): void {
  confirming.value = undefined
  void nextTick(() => (opener?.isConnected ? opener : heading.value)?.focus())
}
function confirmed(): void {
  const current = ticket.value
  const kind = confirming.value
  closeQuestion()
  if (!current || !kind) return
  const done = kind === 'resolve' ? workflow.resolveTicket(current.path) : workflow.archiveTicket(current.path)
  // Der Knopf, der fragte, verschwindet danach: Der Fokus geht auf die Überschrift, nicht verloren.
  void done.then(async (written) => {
    if (!written) return
    await nextTick()
    if (!opener?.isConnected) heading.value?.focus()
  })
}

function archive(): void {
  const current = ticket.value
  if (!current) return
  if (!isClosed(current) && current.status !== 'wontfix') return ask('archive')
  void workflow.archiveTicket(current.path)
}

// Ein anderes Ticket: oben anfangen, Fokus auf die Überschrift (workflow-board/25: Sie steht im Kopf, nicht im Inhalt).
watch(() => workflow.ticketPath, async (path) => {
  if (!path) return
  confirming.value = undefined
  await nextTick()
  panel.value?.scrollTo({ top: 0 })
  heading.value?.focus({ preventScroll: true })
}, { immediate: true })

/* Tastatur: Esc blendet aus, Strg/Cmd+Enter startet, Strg/Cmd+1 und 2 wechseln die Ansicht. */
const choosing = ref(false)
function keydown(event: KeyboardEvent): void {
  if (event.defaultPrevented || choosing.value || document.querySelector('dialog:modal')) return
  if (event.key === 'Escape') {
    event.preventDefault()
    workflow.closeTicket()
    void nextTick(() => document.querySelector<HTMLElement>('.card-title[aria-current], #board-title')?.focus())
    return
  }
  if (!event[shortcut.modifier] || event.shiftKey || event.altKey) return
  if (event.key === 'Enter' && (openFirst.value || next.value?.canStart)) {
    event.preventDefault()
    primary()
  } else if (event.key === '1' || event.key === '2') {
    event.preventDefault()
    workflow.tab = event.key === '1' ? 'overview' : 'markdown'
  }
}
</script>

<template>
  <aside v-if="ticket" class="ticket-details" :aria-label="t.workflow.ticket.label" @keydown="keydown">
    <header class="head">
      <div class="heading">
        <p class="meta">
          <span class="feature-name">{{ workflow.feature?.title }}</span>
          <span class="kind" :class="{ bug: ticket.type === 'bug' }">
            <AppIcon v-if="ticket.type === 'bug'" name="bug" /> {{ workflow.typeName(ticket.type) }}
          </span>
          <span class="saving" aria-live="polite">{{ showSaving ? t.workflow.ticketDetails.saving : '' }}</span>
        </p>
        <h2 ref="heading" tabindex="-1"><span class="number">#{{ ticket.number }}</span> {{ ticket.title }}</h2>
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
        <button type="button" :aria-pressed="workflow.tab === 'overview'" :title="`${t.workflow.ticket.overview} (${shortcut.label('1')})`" @click="workflow.tab = 'overview'">
          {{ t.workflow.ticket.overview }}
        </button>
        <button type="button" :aria-pressed="workflow.tab === 'markdown'" :title="`${t.workflow.ticket.markdown} (${shortcut.label('2')})`" @click="workflow.tab = 'markdown'">
          {{ t.workflow.ticket.markdown }}
        </button>
      </div>
    </nav>

    <TicketNotices :ticket="ticket" :busy="busy" />

    <div ref="panel" class="panel-body">
      <template v-if="workflow.tab === 'overview'">
        <!-- Was als Nächstes zu entscheiden ist: Spalte, Status, Blocker, Sessions. -->
        <dl class="fields">
          <div>
            <dt><label for="ticket-column">{{ t.workflow.ticket.column }}</label></dt>
            <dd>
              <span v-if="archived" class="value">{{ t.workflow.ticket.archivedNotice(trackerStatus(ticket.archivedFrom)) }}</span>
              <span v-else-if="closed" class="value">{{ workflow.columnTitle(column) }}</span>
              <template v-else-if="columnByStatus">
                <span class="value">{{ workflow.columnTitle(column) }}</span>
                <small class="muted">{{ t.workflow.ticket.columnByStatus }}</small>
              </template>
              <select
                v-else
                id="ticket-column"
                :value="column"
                :disabled="busy"
                :title="config && columnFromStage(ticket, config) ? t.workflow.ticket.fromStage : t.workflow.ticket.fromStatus"
                @change="setColumn"
              >
                <option v-for="choice in columnChoices" :key="choice.id" :value="choice.id">{{ choice.title }}</option>
              </select>
            </dd>
          </div>
          <div>
            <dt>{{ t.workflow.ticket.status }}</dt>
            <dd>
              <!-- Offen: das Wort ist ein Menü (workflow-board/43). Geschlossen, archiviert, eingestellt: nur das Wort. -->
              <TicketStatusMenu v-if="!closed" :path="ticket.path" :status="ticket.status" :busy="busy" />
              <span
                v-else-if="ticket.status"
                class="status-word"
                :title="sunset ? workflow.statusTitle(ticket.status) : `${workflow.statusTitle(ticket.status)}\n${t.workflow.statusMenu.closedHint}`"
              >{{ workflow.statusLabel(ticket.status) }}</span>
              <span v-else class="muted">{{ t.workflow.ticket.noStatus }}</span>
              <code v-if="ticket.status && workflow.statusLabel(ticket.status) !== ticket.status" class="token">{{ ticket.status }}</code>
              <small v-if="statusComment" class="status-comment">{{ statusComment }}</small>
            </dd>
          </div>
          <div v-if="blockers.length && !closed">
            <dt>{{ t.workflow.ticket.blockedBy }}</dt>
            <dd class="blockers">
              <ul class="plain">
                <li v-for="blocker in blockers" :key="blocker.id">
                  <AppIcon name="lock" />
                  <button v-if="blocker.ticket" type="button" class="text-button blocker" @click="workflow.openTicket(blocker.ticket.path)">
                    <span class="mono">{{ blockerLabel(blocker) }}</span> <span>{{ blocker.ticket.title }}</span>
                  </button>
                  <span v-else class="muted">{{ t.workflow.ticket.missingTicket(blockerLabel(blocker)) }}</span>
                </li>
              </ul>
            </dd>
          </div>
          <div>
            <dt>{{ t.workflow.ticket.sessions }}</dt>
            <dd>
              <span v-if="!linked.length" class="muted">{{ t.workflow.ticket.noSessions }}</span>
              <ul v-else class="plain sessions">
                <li v-for="{ id, session } in linked" :key="id">
                  <button v-if="session && canOpen(session)" type="button" class="text-button session" @click="terminals.openSession(session)">
                    <AppIcon name="terminal" /> <span>{{ titleOf(session) }}</span>
                  </button>
                  <span v-else-if="session" class="session muted" :title="t.workflow.ticket.sessionUnknownLocation">
                    <AppIcon name="terminal" /> <span>{{ titleOf(session) }}</span>
                  </span>
                  <span v-else class="muted">{{ t.workflow.ticket.unknownSession(id) }}</span>
                  <span v-if="session?.status" class="session-state" :class="statusClass(session.status)" :title="statusHint(session.status)">
                    <span class="status-dot"></span> {{ sessionStatusWord(session.status) }}
                  </span>
                </li>
              </ul>
            </dd>
          </div>
        </dl>

        <TicketBrief :ticket="ticket" />

        <section class="section" aria-labelledby="ticket-criteria">
          <div class="section-head">
            <h3 id="ticket-criteria">{{ t.workflow.ticket.criteria }}</h3>
            <small v-if="ticket.criteria.length" class="count">
              {{ t.workflow.ticket.criteriaCount(checkedCount, ticket.criteria.length) }}
            </small>
          </div>
          <div v-if="ticket.criteria.length" class="progress" aria-hidden="true">
            <span :style="{ width: `${progress}%` }"></span>
          </div>
          <ul class="rows criteria">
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
                @click="removeCriterion(index, criterion)"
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

        <TicketReferences v-model:choosing="choosing" :ticket="ticket" :read-only="closed" :busy="busy" />

        <section v-if="comments.length" class="section comments">
          <details>
            <summary>{{ t.workflow.sections.commentsCount(comments.length) }}</summary>
            <ul class="comment-list">
              <li v-for="(comment, index) in comments" :key="index">{{ comment }}</li>
            </ul>
          </details>
        </section>
      </template>
      <div v-else class="markdown">
        <button type="button" class="text-button path" :title="t.workflow.ticket.openReference(ticket.path)" @click="terminals.showFile(ticket.path)">
          <AppIcon name="file" /> <span class="mono">{{ ticket.path }}</span>
        </button>
        <pre>{{ ticket.markdown }}</pre>
      </div>
    </div>

    <footer>
      <p v-if="footerHint" id="ticket-footer-hint" class="hint">{{ footerHint }}</p>
      <div class="actions">
        <button v-if="archived" type="button" class="button" :disabled="busy" @click="workflow.restoreTicket(ticket.path)">
          <AppIcon name="history" /> {{ t.workflow.ticket.restore }}
        </button>
        <button v-else type="button" class="button quiet archive-action" :disabled="busy" @click="archive">
          {{ t.workflow.ticket.archive }}
        </button>
        <button v-if="reopenable" type="button" class="button" :disabled="busy" @click="workflow.reopenTicket(ticket.path)">
          <AppIcon name="history" /> {{ t.workflow.reopen.action }}
        </button>
        <template v-if="!closed">
          <span class="close-wrap" :title="refusal ? t.workflow.ticket.resolveHint[refusal] : undefined">
            <button
              type="button"
              class="button"
              :disabled="!!refusal || busy"
              :aria-describedby="refusal ? 'ticket-close-refusal' : undefined"
              @click="ask('resolve')"
            >
              {{ t.workflow.ticket.resolve }}
            </button>
          </span>
          <span v-if="refusal" id="ticket-close-refusal" class="visually-hidden">{{ t.workflow.ticket.resolveHint[refusal] }}</span>
        </template>
        <button
          v-if="openFirst"
          type="button"
          class="button primary"
          :title="`${t.workflow.ticketDetails.openSession} (${shortcut.label('Enter')})`"
          @click="primary()"
        >
          <AppIcon name="terminal" /> {{ t.workflow.ticketDetails.openSession }}
        </button>
        <TemplateSplitButton
          v-else-if="next && template"
          :entry="entry"
          :subject="() => workflow.ticketSubject(ticket!)"
          arrow-class="button primary"
          :disabled="!next.canStart || busy"
          :context="t.workflow.templates.picker.forTicket(`#${ticket.number}`, ticket.title)"
          @start="(choice) => workflow.startSession(ticket!.path, choice)"
        >
          <button
            type="button"
            class="button primary main"
            :disabled="!next.canStart || busy"
            :title="next.canStart ? `${t.workflow.templates.picker.startWith(template.name)}. ${workflow.phaseExplain(next.phase)} (${shortcut.label('Enter')}). ${t.workflow.templates.picker.altHint}` : undefined"
            :aria-describedby="footerHint ? 'ticket-footer-hint' : undefined"
            @click="(event: MouseEvent) => primary(event.altKey)"
          >
            <AppIcon name="play" /> {{ template.name }}
          </button>
        </TemplateSplitButton>
      </div>
    </footer>
    <TicketConfirmDialog
      v-if="confirming === 'resolve'"
      :title="t.workflow.ticket.resolveDialog.title(`#${ticket.number}`)"
      :text="t.workflow.ticket.resolveDialog.text"
      :confirm="t.workflow.ticket.resolveDialog.confirm"
      icon="check"
      @close="closeQuestion"
      @confirm="confirmed"
    />
    <TicketConfirmDialog
      v-else-if="confirming === 'archive'"
      :title="t.workflow.ticket.archiveDialog.title(`#${ticket.number}`)"
      :text="t.workflow.ticket.archiveDialog.text(`#${ticket.number}`)"
      :confirm="t.workflow.ticket.archiveDialog.confirm"
      icon="archive"
      @close="closeQuestion"
      @confirm="confirmed"
    />
  </aside>
  <aside v-else-if="workflow.ticketPath" class="ticket-details" :aria-label="t.workflow.ticket.label">
    <header class="head gone">
      <p class="muted">{{ t.workflow.ticket.gone }}</p>
      <button type="button" class="icon-button close" :aria-label="t.workflow.ticket.close" :title="t.workflow.ticket.close" @click="workflow.closeTicket()">
        <AppIcon name="close" />
      </button>
    </header>
  </aside>
</template>

<style scoped>
/* Ruhig und dicht: eine Fläche, klare Abschnitte, Aktionen unten fest. */
.ticket-details {
  container: details / inline-size;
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
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 6px;
  color: var(--muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-round);
  white-space: nowrap;
}

.kind .ui-icon {
  width: 12px;
  height: 12px;
}

.kind.bug {
  color: var(--red);
  background: var(--red-bg);
  border-color: var(--red-line);
}

.saving:empty {
  display: none;
}

h2 {
  margin: 0;
  font-size: var(--text-l);
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.number {
  margin-right: 2px;
  color: var(--muted);
  font-family: var(--mono);
  font-weight: 400;
  font-size: 0.875em;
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

.panel-body {
  flex: 1;
  min-height: 0;
  padding: 16px;
  overflow: auto;
  scrollbar-gutter: stable;
}

/* Der Stand: Name links, Wert rechts, in einer eingelassenen Fläche. */
.fields {
  display: grid;
  grid-template-columns: minmax(80px, max-content) minmax(0, 1fr);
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

.status-comment,
.muted {
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

/* Status als Wort; der Tracker-Wert klein daneben, wie er in der Datei steht. */
.status-word {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.token {
  padding: 0 5px;
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
  line-height: 20px;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  overflow-wrap: anywhere;
}

.plain {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.plain li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}

/* Blocker: neutral, Schloss und Wort tragen die Bedeutung (kein Bernstein: das heißt „braucht dich“). */
.blockers li > .ui-icon {
  margin-top: 3px;
  color: var(--muted);
}

.blocker {
  min-width: 0;
  overflow-wrap: anywhere;
}

.blocker:hover:not(:disabled) span + span {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.sessions li {
  align-items: center;
  justify-content: space-between;
}

.session {
  display: inline-flex;
  flex: 1;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.session .ui-icon {
  margin-top: 2px;
  color: var(--muted);
}

.session-state {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  min-height: 22px;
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

@media (prefers-reduced-motion: reduce) {
  .progress span {
    transition: none;
  }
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

/* Kommentare: eingeklappt, nur lesen. */
.comments summary {
  font-size: var(--text-m);
  font-weight: 600;
  cursor: pointer;
}

.comments summary::marker {
  color: var(--muted);
}

.comment-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 8px 0 0;
  padding-left: 18px;
  color: var(--muted);
  line-height: 1.5;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

/* Markdown: der Pfad öffnet die Datei in der Vorschau. */
.markdown .path {
  align-items: flex-start;
  margin: 0 0 8px;
  color: var(--muted);
}

.markdown .path:hover {
  color: var(--text);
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

/* Aktionen unten fest, in einer Zeile; darüber, was der Hauptknopf bewirkt. */
footer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line);
}

.hint {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.close-wrap {
  display: inline-flex;
}

/* Seltener und folgenreicher als Schließen und Starten: abgesetzt links. */
.archive-action {
  margin-inline-end: auto;
  padding-inline: 8px;
}

/* Sehr schmal: die Knöpfe teilen sich die Breite, höchstens zwei Zeilen. */
@container details (max-width: 360px) {
  .actions > *,
  .close-wrap .button {
    flex: 1 1 auto;
  }

  .archive-action {
    margin-inline-end: 0;
  }
}
</style>

<style>
/* Gemeinsam für die Teile der Ticket-Details (Auftrag, Dateien). Nicht `scoped`: eigene Komponenten. */
.ticket-details .section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 16px 0;
  border-top: 1px solid var(--line);
}

.ticket-details .section:last-child {
  padding-bottom: 0;
}

.ticket-details .section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.ticket-details h3 {
  margin: 0;
  font-size: var(--text-m);
  font-weight: 600;
}

.ticket-details .count {
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ticket-details .mono {
  min-width: 0;
  font-family: var(--mono);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

/* Zeilen: Kriterien und Dateien. Hover hebt die ganze Zeile. */
.ticket-details .rows {
  display: flex;
  flex-direction: column;
  margin: 0 -6px;
  padding: 0;
  list-style: none;
}

.ticket-details .rows li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  min-height: 32px;
  padding: 0 6px;
  border-radius: var(--radius-s);
}

.ticket-details .rows li:hover,
.ticket-details .rows li:focus-within {
  background: var(--hover);
}

.ticket-details .rows li > .row-action {
  color: var(--hidden);
}

.ticket-details .rows li:hover > .row-action,
.ticket-details .rows li:focus-within > .row-action {
  color: var(--muted);
}

.ticket-details .rows li > .row-action:hover:not(:disabled) {
  color: var(--text);
  background: var(--line);
}

.ticket-details .rows .reference {
  flex: 1;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  padding: 6px 0;
  line-height: 20px;
}

.ticket-details .rows .reference .ui-icon {
  margin-top: 2px;
  color: var(--muted);
}

.ticket-details .manual {
  display: flex;
  gap: 8px;
  min-width: 0;
}

.ticket-details .manual input {
  flex: 1;
  min-width: 0;
}
</style>

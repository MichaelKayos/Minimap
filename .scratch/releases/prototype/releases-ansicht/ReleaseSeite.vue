<script setup lang="ts">
/**
 * Die Seite eines Releases: Kopf mit Version, Name, Daten, Status und Stand, darunter die Abschnitte Umfang mit
 * Risiken (D18), Freigabe (D18), Pipeline (D19), Release Notes (D20) und, nach dem Veröffentlichen, Nachbeobachtung
 * (D21). Ein veröffentlichtes Release ist fest und lässt sich nur lesen (D9).
 */
import { computed } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import EpicStand from '@src/renderer/src/components/workflow/EpicStand.vue'
import type { Criterion, Release, StepState, Ticket, TicketState } from './daten'
import { useDates, useDraft, type Tab } from './kontext'
import { daysUntil, isOpen, standOf } from './planung'
import ZustandWort from './ZustandWort.vue'

const props = defineProps<{ release: Release }>()

const { planning, view, t, record } = useDraft()
const date = useDates()

const open = computed(() => isOpen(props.release))
const tickets = computed(() => planning.releaseTickets(props.release))
const stand = computed(() => standOf(tickets.value))
const days = computed(() => (props.release.planned ? daysUntil(props.release.planned) : undefined))

const tabs = computed<Tab[]>(() =>
  open.value ? ['scope', 'readiness', 'pipeline', 'notes'] : ['scope', 'pipeline', 'notes', 'followUp']
)
const tab = computed(() => (tabs.value.includes(view.tab) ? view.tab : 'scope'))

const order: TicketState[] = ['needs-you', 'blocked', 'running', 'review', 'open']
const pendingTickets = computed(() =>
  tickets.value
    .filter((ticket) => ticket.state !== 'done')
    .sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state))
)
const CAP = 6
const shared = computed(() => tickets.value.filter((ticket) => planning.releasesOfTicket(ticket.id).length > 1))
const met = computed(() => props.release.criteria.filter((criterion) => criterion.state === 'done').length)
/** Ein Kriterium ohne Ticket abhaken (D23); geschrieben würde die Release-Datei. */
function tick(criterion: Criterion): void {
  criterion.state = criterion.state === 'done' ? 'open' : 'done'
  record('criterion', `${props.release.version}: ${criterion.title} = ${criterion.state}`)
}
const started = computed(() => props.release.pipeline.some((step) => step.state !== 'waiting'))
const failed = computed(() =>
  props.release.pipeline.some((step) => step.parts?.some((part) => part.state === 'failed') || step.state === 'failed')
)

const reference = (ticket: Ticket): string => (ticket.feature ? `${ticket.feature} #${ticket.number}` : `#${ticket.number}`)
const stepClass = (state: StepState): string =>
  state === 'running' ? 'status-running' : state === 'failed' ? 'status-failed' : state === 'ready' ? 'status-free' : 'waiting'
</script>

<template>
  <div class="release-page">
    <header class="head">
      <button type="button" class="button quiet back-link" @click="view.page = undefined">
        <AppIcon name="back" />{{ t.release.back }}
      </button>
      <div class="title-row">
        <h1 class="page-title">
          <span class="version">{{ release.version }}</span> {{ release.name }}
        </h1>
        <div class="actions">
          <span v-if="!open" class="quiet-badge"><AppIcon name="lock" />{{ t.release.readOnly }}</span>
          <button
            v-else
            type="button"
            class="button primary"
            @click="view.dialog = { kind: 'publish', version: release.version }"
          >
            {{ t.release.publish }}
          </button>
        </div>
      </div>
      <dl class="facts">
        <div>
          <dt>{{ t.release.statusLabel }}</dt>
          <dd v-if="open">
            <select v-model="release.status" :aria-label="t.release.statusLabel" @change="record('status', release.status)">
              <option value="planned">{{ t.status.planned }}</option>
              <option value="in-progress">{{ t.status['in-progress'] }}</option>
              <option value="cancelled">{{ t.status.cancelled }}</option>
            </select>
          </dd>
          <dd v-else>{{ t.status[release.status] }}</dd>
        </div>
        <div>
          <dt>{{ t.release.planned }}</dt>
          <dd>
            <template v-if="release.planned">
              {{ date(release.planned) }}
              <span v-if="open && days !== undefined" class="when" :class="{ late: days < 0 }">
                {{ days < 0 ? t.overdue(-days) : t.inDays(days) }}
              </span>
            </template>
            <template v-else>{{ t.noDate }}</template>
          </dd>
        </div>
        <div v-if="release.released">
          <dt>{{ t.release.released }}</dt>
          <dd>{{ date(release.released) }}</dd>
        </div>
      </dl>
      <div class="progress">
        <template v-if="release.status === 'released'">
          <p>
            {{ t.shipped(release.shipped ?? 0) }}
            <span v-if="release.moved" class="muted">· {{ t.release.moved(release.moved) }}</span>
          </p>
        </template>
        <template v-else-if="stand.total">
          <span class="bar" aria-hidden="true">
            <span class="done" :style="{ width: `${stand.done}%` }"></span>
            <span class="stuck" :style="{ width: `${stand.stuck}%` }"></span>
          </span>
          <p>{{ t.progress(stand.closed, stand.total) }}</p>
        </template>
        <p v-else class="muted">{{ t.noScope }}</p>
      </div>
      <div class="segmented tabs" role="tablist" :aria-label="t.release.tabsLabel">
        <button
          v-for="name in tabs"
          :key="name"
          type="button"
          role="tab"
          :aria-selected="tab === name"
          @click="view.tab = name"
        >
          {{ t.release.tabs[name] }}
          <span v-if="name === 'readiness' && release.criteria.length" class="tab-count"
            >{{ met }}/{{ release.criteria.length }}</span
          >
          <span v-if="name === 'followUp' && release.followUp.length" class="tab-count">{{ release.followUp.length }}</span>
        </button>
      </div>
    </header>

    <div class="content" role="tabpanel">
      <template v-if="tab === 'scope'">
        <section v-if="open && (stand.needsYou || stand.blocked || shared.length || (days !== undefined && days < 0))">
          <h2>{{ t.release.risks }}</h2>
          <ul class="risks">
            <li v-if="days !== undefined && days < 0"><AppIcon name="warning" />{{ t.release.planned }} {{ t.overdue(-days) }}</li>
            <li v-if="stand.needsYou" class="status-label status-needs-you">
              <span class="status-dot" aria-hidden="true"></span>
              <span class="status-word">{{ t.needsYou(stand.needsYou) }}</span>
            </li>
            <li v-if="stand.blocked"><AppIcon name="lock" />{{ t.blocked(stand.blocked) }}</li>
            <li v-if="shared.length"><AppIcon name="link" />{{ t.release.shared(shared.length) }}</li>
          </ul>
        </section>

        <section v-if="open && pendingTickets.length">
          <h2>{{ t.release.attention }} <span class="count">{{ pendingTickets.length }}</span></h2>
          <ul class="rows">
            <li v-for="ticket in pendingTickets.slice(0, CAP)" :key="ticket.id">
              <span class="reference">{{ reference(ticket) }}</span>
              <span class="row-title">{{ ticket.title }}</span>
              <ZustandWort :state="ticket.state" />
            </li>
          </ul>
          <p v-if="pendingTickets.length > CAP" class="more-open">{{ t.release.moreOpen(pendingTickets.length - CAP) }}</p>
        </section>

        <section>
          <h2>{{ t.release.tabs.scope }} <span class="count">{{ release.scope.length }}</span></h2>
          <p v-if="!release.scope.length" class="muted">{{ t.noScope }}</p>
          <ul class="rows scope">
            <li v-for="entry in release.scope" :key="`${entry.kind}:${entry.id}`">
              <AppIcon :name="entry.kind === 'epic' ? 'layers' : entry.kind === 'feature' ? 'board' : 'ticket'" class="kind-icon" />
              <span class="row-title">
                <strong>{{ planning.titleOf(entry) }}</strong>
                <span class="kind">{{ t.kind[entry.kind] }}</span>
              </span>
              <span v-if="entry.kind !== 'ticket'" class="stand"><EpicStand :sums="standOf(planning.ticketsOf(entry))" /></span>
              <ZustandWort v-else-if="planning.ticketOf(entry.id)" :state="planning.ticketOf(entry.id)?.state ?? 'open'" />
            </li>
          </ul>
        </section>
      </template>

      <template v-else-if="tab === 'readiness'">
        <section v-if="release.criteria.length">
          <span class="bar wide" aria-hidden="true">
            <span class="done" :style="{ width: `${(met / release.criteria.length) * 100}%` }"></span>
          </span>
          <p class="lead">{{ t.readiness.met(met, release.criteria.length) }}</p>
          <ul class="rows">
            <li v-for="criterion in release.criteria" :key="criterion.title">
              <span class="reference">{{ criterion.ticket?.replace('/', ' #') }}</span>
              <span class="row-title">{{ criterion.title }}</span>
              <label v-if="!criterion.ticket" class="by-hand">
                <input type="checkbox" :checked="criterion.state === 'done'" @change="tick(criterion)" />
                <span>{{ t.readiness.state[criterion.state] }}</span>
              </label>
              <span v-else-if="criterion.state === 'running'" class="status-label status-running">
                <span class="status-dot" aria-hidden="true"></span>
                <span class="status-word">{{ t.readiness.state.running }}</span>
              </span>
              <span v-else class="plain" :class="criterion.state">
                <AppIcon v-if="criterion.state === 'done'" name="check" />{{ t.readiness.state[criterion.state] }}
              </span>
            </li>
          </ul>
          <div class="section-actions">
            <button type="button" class="button" @click="record('criterion-add', release.version)">{{ t.readiness.add }}</button>
          </div>
        </section>
        <section v-else class="blank">
          <p class="muted">{{ t.readiness.none }}</p>
          <button type="button" class="button" @click="record('criterion-add', release.version)">{{ t.readiness.add }}</button>
        </section>
      </template>

      <template v-else-if="tab === 'pipeline'">
        <section>
          <p class="source"><code>{{ t.pipeline.workflow }}</code> · <code>{{ t.pipeline.tag(release.version) }}</code></p>
          <ol class="steps">
            <li v-for="step in release.pipeline" :key="step.id">
              <span class="step-name">{{ t.pipeline.steps[step.id] }}</span>
              <span class="status-label" :class="stepClass(step.state)">
                <span v-if="step.state !== 'waiting'" class="status-dot" aria-hidden="true"></span>
                <span class="status-word">{{ t.pipeline.state[step.state] }}</span>
              </span>
              <ul v-if="step.parts && started" class="parts">
                <li v-for="part in step.parts" :key="part.name">
                  <span>{{ part.name }}</span>
                  <span class="status-label" :class="stepClass(part.state)">
                    <span v-if="part.state !== 'waiting'" class="status-dot" aria-hidden="true"></span>
                    <span class="status-word">{{ t.pipeline.state[part.state] }}</span>
                  </span>
                </li>
              </ul>
            </li>
          </ol>
          <div v-if="open" class="section-actions">
            <button v-if="!started" type="button" class="button" @click="record('pipeline-start', release.version)">
              <AppIcon name="play" />{{ t.pipeline.start }}
            </button>
            <button v-else-if="failed" type="button" class="button" @click="record('pipeline-retry', release.version)">
              <AppIcon name="reload" />{{ t.pipeline.retry }}
            </button>
          </div>
        </section>
      </template>

      <template v-else-if="tab === 'notes'">
        <section v-if="release.notes" class="notes">
          <p class="source">
            <span class="quiet-badge">{{ t.notes.draft }}</span>
            {{ t.notes.from(release.shipped ?? stand.closed) }} · <code>.scratch/releases/plan/{{ release.version }}.md</code>
          </p>
          <h3>{{ t.notes.added }}</h3>
          <ul>
            <li v-for="item in release.notes.added" :key="item">{{ item }}</li>
          </ul>
          <h3>{{ t.notes.fixed }}</h3>
          <ul>
            <li v-for="item in release.notes.fixed" :key="item">{{ item }}</li>
          </ul>
          <div v-if="open" class="section-actions">
            <button type="button" class="button" @click="record('notes', release.version)">{{ t.notes.regenerate }}</button>
          </div>
        </section>
        <section v-else class="blank">
          <p class="muted">{{ t.notes.none }}</p>
          <button type="button" class="button" @click="record('notes', release.version)">{{ t.notes.generate }}</button>
        </section>
      </template>

      <template v-else>
        <section v-if="release.followUp.length">
          <h2>{{ t.followUp.reported(release.followUp.length) }}</h2>
          <ul class="rows">
            <li v-for="item in release.followUp" :key="item.ref">
              <span class="reference">{{ item.ref.replace('/', ' #') }}</span>
              <span class="row-title">
                {{ item.title }}
                <span class="kind">{{ t.followUp.kind[item.kind] }}</span>
              </span>
              <span v-if="item.state === 'running'" class="status-label status-running">
                <span class="status-dot" aria-hidden="true"></span>
                <span class="status-word">{{ t.followUp.state.running }}</span>
              </span>
              <span v-else class="plain" :class="item.state">
                <AppIcon v-if="item.state === 'done'" name="check" />{{ t.followUp.state[item.state] }}
              </span>
            </li>
          </ul>
        </section>
        <section v-else class="blank">
          <p class="muted">{{ t.followUp.none }}</p>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
.release-page {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.head {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: 0 var(--page-inline) 14px;
  border-bottom: 1px solid var(--line);
}

.title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px 16px;
  width: 100%;
}

.page-title {
  margin: 0;
}

.version {
  font-variant-numeric: tabular-nums;
}

.actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.quiet-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.quiet-badge .ui-icon {
  width: 12px;
  height: 12px;
}

.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 28px;
  margin: 0;
}

.facts dt {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.facts dd {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-height: 28px;
  margin: 2px 0 0;
  font-variant-numeric: tabular-nums;
}

.facts select {
  min-height: 28px;
  padding: 2px 6px;
  font: inherit;
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}

.when {
  color: var(--muted);
  font-size: var(--text-m);
}

.when.late {
  color: var(--text);
  font-weight: 600;
}

.progress {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: min(100%, 520px);
}

.progress p {
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.bar {
  display: flex;
  height: 4px;
  overflow: hidden;
  background: var(--line);
  border-radius: var(--radius-round);
}

.bar.wide {
  width: min(100%, 520px);
}

.bar .done {
  background: var(--muted);
}

.bar .stuck {
  background: repeating-linear-gradient(135deg, var(--muted) 0 2px, transparent 2px 4px);
}

.muted {
  color: var(--muted);
}

.tabs {
  flex-wrap: wrap;
}

.tabs button {
  gap: 6px;
  min-height: 28px;
  padding: 2px 12px;
  font: inherit;
  font-size: var(--text-m);
}

.tab-count {
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

.content {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 24px;
  min-height: 0;
  padding: 18px var(--page-inline) 24px;
  overflow-y: auto;
}

section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 860px;
}

h2 {
  margin: 0;
  font-size: var(--text-base);
  font-weight: 700;
}

h2 .count {
  margin-left: 4px;
  color: var(--hidden);
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}

.risks {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 20px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--text-m);
}

.risks li {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.risks .ui-icon,
.plain .ui-icon {
  width: 13px;
  height: 13px;
  color: var(--muted);
}

.rows {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.rows li {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 38px;
  padding: 6px 12px;
  font-size: var(--text-m);
}

.rows li + li {
  border-top: 1px solid var(--line);
}

.reference {
  flex: 0 0 148px;
  overflow: hidden;
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-title {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.row-title strong {
  font-weight: 600;
}

.kind {
  color: var(--muted);
  font-size: var(--text-s);
}

.kind-icon {
  flex: none;
  width: 15px;
  height: 15px;
  color: var(--muted);
}

.scope .stand {
  display: flex;
  flex: 0 0 clamp(200px, 34%, 280px);
  flex-direction: column;
  gap: 6px;
}

.by-hand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--muted);
  white-space: nowrap;
  cursor: pointer;
}

.plain {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--muted);
  white-space: nowrap;
}

.more-open {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.lead {
  margin: 0;
  font-size: var(--text-base);
  font-variant-numeric: tabular-nums;
}

.source {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin: 0 0 4px;
  color: var(--muted);
  font-size: var(--text-s);
}

code {
  font-family: var(--mono);
  font-size: var(--text-s);
}

.steps {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.steps > li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 4px 12px;
  align-items: center;
  min-height: 40px;
  padding: 8px 12px;
  font-size: var(--text-m);
}

.steps > li + li {
  border-top: 1px solid var(--line);
}

.step-name {
  font-weight: 600;
}

.steps .status-label.waiting .status-word {
  color: var(--muted);
  font-weight: 400;
}

.parts {
  display: flex;
  grid-column: 1 / -1;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0 0 2px 14px;
  list-style: none;
  color: var(--muted);
}

.parts li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.section-actions {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}

.notes h3 {
  margin: 8px 0 0;
  font-size: var(--text-m);
  font-weight: 700;
}

.notes ul {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin: 0;
  padding-left: 18px;
  font-size: var(--text-base);
}

.blank {
  align-items: flex-start;
  gap: 10px;
}

.blank p {
  margin: 0;
}

@container (max-width: 640px) {
  .reference {
    flex-basis: 104px;
  }

  .rows.scope li {
    flex-wrap: wrap;
  }

  .scope .stand {
    flex: 1 0 100%;
  }
}
</style>

<script setup lang="ts">
/**
 * Ein Worktree im Reiter „Worktrees“ (worktree-management/09, Runde 3, wie im
 * Clickdummy): Name mit ⋯, dann dieselben Felder in derselben Reihenfolge wie im
 * Kopf der Ansicht (worktree-management/32): Faktenwörter · Besitzer,
 * `Branch ← Basis`, der Schritt als Wort, kein Knopf. Darunter höchstens zwei
 * Sessions wie Zeilen im Session-Baum (Statuswort als Tooltip und im
 * zugänglichen Namen, Q32) und „+n“, das die Ansicht öffnet. Den Fokus, die
 * Pfeiltasten und das Menü führt WorktreeList.vue; Knöpfe darin sind nur für
 * die Maus (`tabindex="-1"`), die Tastatur erreicht alles über Enter und das Menü.
 */
import { computed } from 'vue'
import { worktreeName, type WorktreeView } from '../../../../shared/git/worktrees'
import type { TicketProgress } from '../../../../shared/git/worktree-preselect'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { sessionStatusWord, statusClass, titleOf } from '../../sessions/status'
import { worktreeFactWords, worktreeStateText } from '../../sessions/worktree-facts'
import type { WorktreeActions } from '../../sessions/worktree-offers'
import { ownerParts, sessionPreview } from '../../sessions/worktree-list'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{
  worktree: WorktreeView
  /** Seine Sessions, ohne archivierte. */
  sessions: Session[]
  /** Der Titel eines Features nach seinem Ordner. */
  featureTitle: (id: string) => string | undefined
  /** Trägt die eine Tab-Stelle der Liste. */
  active: boolean
  /** Seine Ansicht ist offen. */
  current: boolean
  /** Der Schritt, gesperrt mit dem Wort, warum: „Aufräumen · 1 Session läuft“; fehlt er, ist keiner dran (Q45). */
  step: WorktreeActions['step']
  /** Wie weit sein Ticket im Board ist (worktree-management/28). */
  ticket?: TicketProgress | undefined
}>()
const emit = defineEmits<{
  open: []
  'open-session': [session: Session]
  menu: [x: number, y: number, opener: HTMLElement]
}>()

const t = useMessages()

const name = computed(() => worktreeName(props.worktree.path))
const facts = computed(() => worktreeFactWords(props.worktree, props.ticket))
const owner = computed(() => ownerParts(props.worktree.owner, props.featureTitle))
const ownerText = computed(() =>
  owner.value
    ? [owner.value.feature, owner.value.number].filter(Boolean).join(' ')
    : t.value.sidebar.worktreeList.noOwner
)
const branch = computed(() => props.worktree.branch ?? '')
const base = computed(() => props.worktree.base ?? '')
const preview = computed(() => sessionPreview(props.sessions))
/** Vorgelesen: Name, Zustand, Besitzer, Branch und Schritt, wie das Auge sie liest. */
const label = computed(() =>
  [
    name.value,
    worktreeStateText(props.worktree, props.ticket),
    ownerText.value,
    base.value ? `${branch.value} ← ${base.value}` : branch.value,
    props.step?.label
  ]
    .filter(Boolean)
    .join(', ')
)

function sessionLabel(session: Session): string {
  return [titleOf(session), sessionStatusWord(session.status)].filter(Boolean).join(', ')
}

function menuFromButton(event: MouseEvent): void {
  const button = event.currentTarget as HTMLElement
  const box = button.getBoundingClientRect()
  emit('menu', box.left, box.bottom + 4, button)
}

function menuFromPointer(event: MouseEvent): void {
  emit('menu', event.clientX, event.clientY, event.currentTarget as HTMLElement)
}
</script>

<template>
  <li
    role="treeitem"
    aria-level="1"
    class="worktree-item side-row"
    :class="{ current }"
    :tabindex="active ? 0 : -1"
    :aria-label="label"
    :aria-current="current ? 'page' : undefined"
    data-worktree-item
    :data-path="worktree.path"
    @click="emit('open')"
    @contextmenu.prevent="menuFromPointer"
  >
    <div class="head">
      <AppIcon name="branch" class="small" />
      <bdi class="name truncate" :title="name">{{ name }}</bdi>
      <button
        type="button"
        class="icon-button more"
        tabindex="-1"
        :aria-label="t.sidebar.worktreeList.actions(name)"
        aria-haspopup="menu"
        @click.stop="menuFromButton"
      >
        <AppIcon name="more" />
      </button>
    </div>
    <div class="line facts">
      <span v-for="fact in facts" :key="fact.kind" class="fact">
        <span class="state" :class="{ missing: fact.kind === 'missing' }">{{ fact.text }}</span>
        <span class="separator" aria-hidden="true">·</span>
      </span>
      <span class="owner">
        {{ owner?.feature ?? ownerText }}
        <span v-if="owner?.number" class="number">{{ owner.number }}</span>
      </span>
    </div>
    <div v-if="branch" class="line branch" :title="base ? `${branch} ← ${base}` : branch">
      <bdi class="branch-name">{{ branch }}</bdi>
      <span v-if="base" class="base">← {{ base }}</span>
    </div>
    <div v-if="step" class="line step" :class="{ held: !step.enabled }">
      <AppIcon name="arrow" />
      <span class="step-label">{{ step.label }}</span>
    </div>
    <ul v-if="preview.shown.length" class="sessions">
      <li v-for="session in preview.shown" :key="session.id">
        <button
          type="button"
          class="session-row"
          :class="statusClass(session.status)"
          tabindex="-1"
          :title="sessionStatusWord(session.status)"
          :aria-label="sessionLabel(session)"
          @click.stop="emit('open-session', session)"
        >
          <span class="dot status-dot" aria-hidden="true"></span>
          <span class="title">{{ titleOf(session) }}</span>
        </button>
      </li>
      <li v-if="preview.more">
        <button
          type="button"
          class="more-sessions"
          tabindex="-1"
          :aria-label="t.sidebar.worktreeList.moreLabel(preview.more)"
          @click.stop="emit('open')"
        >
          {{ t.sidebar.worktreeList.more(preview.more) }}
        </button>
      </li>
    </ul>
  </li>
</template>

<style scoped>
.worktree-item {
  min-width: 0;
  padding: 6px 4px 6px 8px;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.head {
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: 26px;
}

.head > svg {
  flex: none;
  color: var(--hidden);
}

.name {
  flex: 1;
  min-width: 0;
  font-family: var(--mono);
  font-size: var(--text-m);
  font-weight: 600;
}

.more {
  width: 24px;
  height: 24px;
}

.line {
  display: flex;
  gap: 6px;
  min-width: 0;
  padding-left: 21px;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

/* Bricht zwischen den Angaben um; der Punkt bleibt am Wort davor. Nur was allein zu breit ist, bricht in sich. */
.facts {
  flex-wrap: wrap;
  gap: 0 4px;
}

.fact {
  min-width: 0;
  overflow-wrap: break-word;
  white-space: normal;
}

.separator {
  margin-inline-start: 4px;
}

.state {
  color: var(--text);
  font-weight: 600;
}

.state.missing {
  color: var(--red);
}

.owner {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.number {
  color: var(--hidden);
  font-family: var(--mono);
}

.branch {
  gap: 5px;
  color: var(--hidden);
  font-family: var(--mono);
}

.branch-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.base {
  flex: none;
  max-width: 45%;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Der Grund einer Sperre bleibt lesbar: Die Zeile bricht um, statt abzuschneiden. */
.step {
  gap: 5px;
  color: var(--text);
  white-space: normal;
}

.step.held {
  color: var(--muted);
}

.step > svg {
  flex: none;
  width: 12px;
  height: 1lh;
  color: var(--hidden);
}

.step-label {
  min-width: 0;
}

.sessions {
  margin: 2px 0 0;
  padding: 0;
  list-style: none;
}

/* Wie eine Zeile im Session-Baum (SessionTreeRow.vue), eine Ebene eingerückt. */
.session-row {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  height: 26px;
  padding: 0 8px 0 21px;
  color: var(--text);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  font: inherit;
  font-size: var(--text-m);
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

.session-row:hover {
  background: var(--hover);
}

.session-row .title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.session-row.status-ended .title {
  color: var(--hidden);
}

.session-row.status-ended .dot {
  background: var(--hidden);
}

.more-sessions {
  display: block;
  padding: 2px 0 2px 35px;
  color: var(--muted);
  background: none;
  border: 0;
  font: inherit;
  font-size: var(--text-s);
  cursor: pointer;
}

.more-sessions:hover {
  color: var(--text);
}
</style>

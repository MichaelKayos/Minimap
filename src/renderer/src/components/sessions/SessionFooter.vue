<script setup lang="ts">
import { computed } from 'vue'
import type { Session } from '../../../../shared/session'
import type { SessionId } from '../../../../shared/brands'
import { useMessages } from '../../composables/use-i18n'
import { footerOrigin, sessionOf, subagentCount, subagentTooltip } from '../../sessions/session-facts'
import { originTitle } from '../../sessions/status'
import { providerOf } from '../../sessions/session-identity'
import { knownWorktreePath, sessionWorktree } from '../../sessions/worktree-facts'
import { useAccountsStore } from '../../stores/accounts'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorktreesStore } from '../../stores/worktrees'
import TicketLink from '../workflow/TicketLink.vue'
import AccountOff from './AccountOff.vue'
import ProviderBadge from './ProviderBadge.vue'
import SessionWorktree from './SessionWorktree.vue'

/**
 * Die Fußzeile unter dem Terminal einer Session (sessions/65), aufgebaut wie
 * die Statuszeile von Claude Code: Anbieter, bei mehreren Konten der Kontoname, Worktree mit Zustand, Model,
 * Herkunft, Subagents und das verknüpfte Ticket, getrennt durch „│“. Eine
 * fehlende Angabe fehlt ganz. Die Zeile steht vom ersten Bild an in fester
 * Höhe da, auch ohne Angaben: So ändert das Terminal seine Größe nicht, wenn
 * Angaben oder Subagents dazukommen (L4, U5). Die Leseansicht zeigt die
 * Subagents in eigener Zeile (`reading`).
 */
const props = defineProps<{
  /** Ohne ID: die neue Session, solange sie startet. */
  sessionId?: SessionId | undefined
  sessions: Session[]
  reading?: boolean
}>()

const worktrees = useWorktreesStore()
const workflow = useWorkflowStateStore()
const accounts = useAccountsStore()
const t = useMessages()
const session = computed(() => sessionOf(props.sessions, props.sessionId))
/** Der Kontoname, nur bei mehr als einem Konto des Anbieters (mehrere-konten/14). */
const account = computed(() => session.value && accounts.nameOf(session.value))
/** Der Worktree der Session: Name, Zustand als Wort und Branch (worktree-management/08). */
const worktree = computed(() => sessionWorktree(session.value, worktrees.worktrees, workflow.ticketProgressOf))
/** Ein Worktree, den Git noch nennt, hat eine Ansicht: Der Name führt zu ihr (worktree-management/22). */
const worktreePath = computed(() => knownWorktreePath(session.value?.worktree, worktrees.worktrees))
/** Im Worktree stehen Worktree und Branch an Stelle der Herkunft, außer „automatisch“ (`footerOrigin`). */
const originText = computed(() => session.value && footerOrigin(session.value, !!worktree.value))
/** Namen und Status der Subagents zeigt der Tooltip, je Zeile einer. */
const agentCount = computed(() => (props.reading ? '' : subagentCount(session.value?.subagents)))
const agentList = computed(() => subagentTooltip(session.value?.subagents))
</script>

<template>
  <!-- Ohne Session steht die Zeile leer da, nur für die Höhe: keine Gruppe für Vorleser. -->
  <footer
    class="session-footer"
    :role="session ? 'group' : undefined"
    :aria-label="session ? t.environment.sessionFooter.label : undefined"
    :aria-hidden="session ? undefined : 'true'"
  >
    <template v-if="session">
      <ProviderBadge class="item provider" :provider-id="providerOf(session)" compact />
      <span v-if="account" class="item account" :title="`${t.providerSettings.account}: ${account}`"
        ><span class="visually-hidden">{{ t.providerSettings.account }}: </span>{{ account }}</span
      >
      <AccountOff class="item" :session="session" />
      <SessionWorktree v-if="worktree" class="item" :worktree="worktree" :path="worktreePath" />
      <span v-if="session.model" class="item model" :title="t.environment.sessionFooter.model">{{
        session.model
      }}</span>
      <span v-if="originText" class="item origin" :title="originTitle(session)">{{ originText }}</span>
      <span v-if="agentCount" class="item subagent-count" :title="agentList">{{ agentCount }}</span>
      <!-- TicketLink hat mehrere Wurzeln und zeigt manchmal nichts: Die Hülle fällt dann weg (CSS). -->
      <span class="item ticket"><TicketLink :session-id="session.id" :status="session.status" /></span>
    </template>
  </footer>
</template>

<style scoped>
/* Feste Höhe (`--session-footer-height`): Die Kachel rechnet mit ihr (styles/components.css). */
.session-footer {
  box-sizing: border-box;
  display: flex;
  flex: 0 0 var(--session-footer-height, 28px);
  align-items: center;
  min-width: 0;
  /* In der Leseansicht so weit eingerückt wie Kopfzeile und Verlauf. */
  padding-inline: var(--reading-inline, 12px);
  overflow: hidden;
  border-top: 1px solid var(--line);
  background: var(--sidebar);
  color: var(--muted);
  font: var(--text-s) / 1.5 var(--mono);
  white-space: nowrap;
  container-type: inline-size;
}

/* Text bleibt ein Block, damit er mit „…“ kürzen kann; Worktree, Ticket und Anbieter ordnen selbst. */
.item {
  flex: none;
  min-width: 0;
}

/*
 * Ein senkrechter Strich trennt, wie in der Statuszeile von Claude Code; vor der ersten Angabe keiner.
 * Vorleser lesen ihn nicht (leerer Alternativtext).
 */
.item + .item::before {
  margin-inline: 8px;
  color: var(--line-strong);
  content: '│' / '';
}

.ticket {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

/* Der Abstand der Hülle kommt nach dem Strich dazu: So steht er rechts wie links 8 px. */
.session-footer > .ticket::before {
  margin-inline-end: 2px;
}

/* Ohne Ticket und ohne Angebot zum Verknüpfen bleibt kein Strich allein stehen. */
.ticket:not(:has(> *)) {
  display: none;
}

/*
 * Wird es eng, kürzen Kontoname, Model, Herkunft, Subagents und Worktree mit „…“, damit das Ticket sichtbar
 * bleibt; das Ticket gibt erst danach nach, am Namen des Features. Im Worktree kürzen Name und
 * Zustand je für sich (SessionWorktree.vue), so schmal wie deren Mindestbreiten, nicht schmaler.
 * Regeln für Kinder anderer Komponenten beginnen mit `.session-footer`: So gewinnen sie gegen deren
 * eigene Regeln, unabhängig von der Ladefolge.
 */
.session-footer > .session-worktree {
  flex: 0 1 auto;
  min-width: 11.5em;
}

.session-footer > .session-worktree.stateless {
  min-width: 6.5em;
}

/* Am Ticket kürzt der Name des Features, die Nummer bleibt (TicketLink.vue). */
.ticket,
.ticket > :deep(.ticket-link) {
  flex: 0 1 auto;
}

/*
 * Scheitert das Verknüpfen, bleibt alles in der einen Zeile: Das rote Wort kürzt mit „…“,
 * „Erneut versuchen“ und ✕ bleiben ganz.
 */
.session-footer > .ticket :deep(.link-failed) {
  flex: 0 1 auto;
  flex-wrap: nowrap;
}

.session-footer > .ticket :deep(.failed-word) {
  min-width: 4ch;
  overflow: hidden;
  text-overflow: ellipsis;
}

.session-footer > .ticket :deep(.link-action) {
  flex: none;
}

.account,
.model,
.origin,
.subagent-count {
  overflow: hidden;
  text-overflow: ellipsis;
}

.model {
  flex: 0 6 auto;
}

/* Höchstens ein Drittel der Zeile; im schmalen Feld bleibt der Anfang des Namens, der Tooltip nennt ihn ganz. */
.account {
  flex: 0 5 auto;
  min-width: calc(17px + 3ch);
  max-width: 33cqi;
}

/* Vom Strich davor und vom Anfang des Worts bleibt etwas stehen. */
.origin,
.subagent-count {
  flex: 0 4 auto;
  min-width: calc(17px + 3ch);
}

/*
 * Wie im Clickdummy: Der Branch fällt zuerst weg, dann das Model; Name und Zustand bleiben.
 * „Verknüpfen“ steht nur noch als Zeichen, Tooltip und Name nennen es weiter.
 */
@container (max-width: 760px) {
  .session-footer > .session-worktree :deep(.worktree-branch) {
    display: none;
  }
}

@container (max-width: 520px) {
  .model,
  .ticket :deep(.link-offer span) {
    display: none;
  }
}

/*
 * Schmale Felder: Herkunft, Anbieter, Subagents und der Name des Worktrees fallen weg;
 * Zustand des Worktrees und Ticket bleiben immer.
 */
@container (max-width: 390px) {
  /* Ohne Namen genügt dem Worktree die Breite seines Zustands. */
  .session-footer > .session-worktree {
    min-width: 4em;
  }

  .origin,
  .session-footer > .provider,
  .subagent-count,
  .session-footer > .session-worktree.stateless,
  .session-footer > .session-worktree :deep(.worktree),
  /* Mit dem Namen geht auch sein Chip, sonst bliebe ein leerer Rahmen stehen. */
  .session-footer > .session-worktree :deep(.worktree-link) {
    display: none;
  }

  /* Der Kontoname beginnt dann die Zeile. */
  .session-footer > .account::before,
  /* Was davor stand, ist weg: Ohne Kontoname beginnt der Zustand die Zeile, ohne Strich und ohne „·“. */
  .session-footer:not(:has(> .account)) > .item.session-worktree::before,
  .session-footer > .session-worktree :deep(.worktree-state)::before {
    content: none;
  }

  /* Ohne Kontoname und Zustand eines Worktrees davor beginnt das Ticket die Zeile. */
  .session-footer:not(:has(> .account, > .session-worktree:not(.stateless))) > .ticket::before {
    content: none;
  }
}
</style>

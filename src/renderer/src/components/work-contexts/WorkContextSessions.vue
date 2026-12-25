<script setup lang="ts">
/**
 * Der Reiter „Sessions“ eines Arbeitsstands (M15, Ticket 58; D48, D54, Clickdummy Weg 03): nur die
 * Chats und Entwürfe, die zu diesem Stand gehören, mit Titel, Agent, Arbeitskopie und Beziehung. Ein
 * Klick öffnet die Session im rechten Seitenbereich, der Editor bleibt stehen; nichts wird gesendet.
 * „Neue Session“ startet bei nativem Standard für diesen Stand, sonst geht es den bisherigen Weg.
 */
import { computed } from 'vue'
import type { Session } from '../../../../shared/session'
import { useCheckoutNames } from '../../composables/use-checkout-names'
import { useMessages } from '../../composables/use-i18n'
import { providerName, providerOf } from '../../sessions/session-identity'
import { titleOf } from '../../sessions/status'
import { useRightSidebarStore } from '../../stores/right-sidebar'
import { useSessionsStore } from '../../stores/sessions'
import { useSessionPanesStore } from '../../stores/session-panes'
import { useWorkContextStart } from '../../composables/use-work-context-start'
import { useWorkContextSessionsStore } from '../../stores/work-context-sessions'
import AppIcon from '../ui/AppIcon.vue'
import WorkContextRowButton from './WorkContextRowButton.vue'

const props = defineProps<{ id: string; heading?: string }>()

const t = useMessages()
const words = computed(() => t.value.workContextSessions)
const store = useWorkContextSessionsStore()
const sessions = useSessionsStore()
const sidebar = useRightSidebarStore()
const sessionPanes = useSessionPanesStore()
const startFor = useWorkContextStart()
const { nameOf } = useCheckoutNames()

/** Die Beziehung als Wort; mit Fassung, wo sie belegt ist (D54). */
function relationWord(relation: ReturnType<typeof store.relation>): string {
  const labels = words.value.relations
  return 'revision' in relation ? labels[relation.kind](relation.revision) : labels[relation.kind]
}

const rows = computed(() =>
  store.links
    .filter((link) => link.contextId === props.id)
    .flatMap((link) => {
      const session = sessions.sessions?.find((item) => item.id === link.session)
      if (!session || session.archived) return []
      const provider = providerName(providerOf(session), t.value.providerSettings)
      const title = session.title || session.lastMessage ? titleOf(session) : words.value.newChat
      const draft = session.hasNativeDraft && !session.lastMessage
      return [{ session, title, provider, draft, relation: relationWord(store.relation(link)) }]
    })
    .sort((a, b) => b.session.lastActivity - a.session.lastActivity)
)

const show = (session: Session) => void sidebar.showSession(session)
const openMain = (session: Session) => void sessionPanes.openSession(session)
const start = () => startFor(props.id)
</script>

<template>
  <section class="work-context-sessions" :aria-label="words.heading">
    <header>
      <h3>{{ heading ?? words.heading }}</h3>
      <button type="button" class="button small" @click="start"><AppIcon name="plus" /> {{ words.newSession }}</button>
    </header>
    <ul v-if="rows.length">
      <li v-for="row in rows" :key="row.session.id">
        <WorkContextRowButton class="row" @click="show(row.session)">
          <AppIcon name="chat" />
          <span class="text">
            <b class="truncate">{{ row.title }}</b>
            <small class="truncate">
              {{ row.provider }} · {{ nameOf(row.session.cwd)
              }}<template v-if="row.draft"> · {{ words.draft }}</template>
            </small>
            <small class="truncate relation">{{ row.relation }}</small>
          </span>
        </WorkContextRowButton>
        <button
          type="button"
          class="button quiet square"
          :aria-label="words.openMain(row.title)"
          :title="words.openMain(row.title)"
          @click="openMain(row.session)"
        >
          <AppIcon name="expand" />
        </button>
      </li>
    </ul>
    <p v-else class="none" role="status">{{ words.none }}</p>
  </section>
</template>

<style scoped>
.work-context-sessions {
  display: grid;
  gap: 8px;
}

header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

h3 {
  margin: 0;
  font-size: var(--text-base);
}

ul {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.row {
  align-items: flex-start;
  gap: 8px;
}

.text {
  display: grid;
  min-width: 0;
}

small,
.none {
  color: var(--muted);
  font-size: var(--text-s);
}

.none {
  margin: 0;
}

.work-context-sessions :deep(svg) {
  flex: none;
  width: 14px;
  height: 14px;
}
</style>

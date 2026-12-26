<script setup lang="ts">
/** Die Tickets eines Pull Requests mit ihrem Stand, der Anfang seiner Beschreibung und die Eckdaten. */
import type { RemotePull, RemotePullView } from '../../../../../shared/remote/pulls'
import { usePrMessages } from '../../../composables/use-pr-messages'
import { useRemoteText } from '../../composables/use-remote-text'
import ChatMessage from '../chat/ChatMessage.vue'
import ClippedText from './ClippedText.vue'
import PullFacts from './PullFacts.vue'
import TicketProgress from './TicketProgress.vue'

defineProps<{
  view: RemotePullView['view']
  project: string
  progress?: RemotePull['progress']
  /** Sein Branch liegt auf dem Rechner in keinem Worktree. */
  noWorktree?: boolean
}>()
const t = useRemoteText()
const messages = usePrMessages()
</script>

<template>
  <section v-if="view.tickets.items.length">
    <h2>{{ t.pulls.tickets }}</h2>
    <TicketProgress v-if="progress" :progress="progress" />
    <ul class="rows">
      <li v-for="(ticket, index) in view.tickets.items" :key="index" class="pairs">
        <span>{{ ticket.name }}</span><span class="quiet">{{ ticket.state ?? t.pulls.ticketUnread }}</span>
      </li>
    </ul>
    <p v-if="view.tickets.total > view.tickets.items.length" class="quiet">
      {{ t.pulls.first(view.tickets.items.length, view.tickets.total) }}
    </p>
  </section>
  <section v-if="view.description.trim()">
    <h2>{{ messages.pullRequests.description }}</h2>
    <!-- Der Text der Plattform ist fremd: kleines Markdown ohne HTML, Verweise und Bilder inaktiv. -->
    <ClippedText>
      <ChatMessage class="description" :text="view.description" :author="messages.pullRequests.description" />
      <p v-if="view.descriptionCut" class="quiet">{{ t.pulls.cut }}</p>
    </ClippedText>
  </section>
  <PullFacts :view="view" :project="project" :no-worktree="noWorktree" />
</template>

<style scoped>
.description {
  margin-top: 0;
}

/* Die Überschrift darüber sagt es schon. */
.description :deep(.author) {
  display: none;
}

.pairs {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 0;
}

.pairs > :first-child {
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>

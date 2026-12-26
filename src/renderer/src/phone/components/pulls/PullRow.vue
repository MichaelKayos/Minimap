<script setup lang="ts">
/** Eine Zeile der Liste: Projekt, Nummer und letzte Änderung, darunter Titel, Frage des Autopiloten, gebaute Tickets und Zustände. */
import { GitPullRequest, GitPullRequestDraft } from '@lucide/vue'
import { computed, useTemplateRef } from 'vue'
import { pullNeedsYou, type RemotePull } from '../../../../../shared/remote/pulls'
import { usePrMessages } from '../../../composables/use-pr-messages'
import { askedQuestion } from '../../pulls/asked-question'
import { useRemoteText } from '../../composables/use-remote-text'
import { useRowFocus } from '../../composables/use-view-focus'
import { laneOf, laneTone } from '../../pulls/pull-list'
import { pullNumber, stateWords } from '../../pulls/pull-words'
import AgeWord from '../ui/AgeWord.vue'
import TicketProgress from './TicketProgress.vue'

const props = defineProps<{
  pull: RemotePull
  /** Keine Überschrift nennt, was mit ihm geschieht: Dann steht es in der Zeile. */
  stated?: boolean
}>()
const t = useRemoteText()
const messages = usePrMessages()
const question = computed(() => (props.pull.question ? askedQuestion(props.pull.question) : undefined))
const lane = computed(() => laneOf(props.pull))
/** Beim Autopiloten und unter „Zur Prüfung“ sagt die Gruppe schon, was die Stufe sagt. */
const states = computed(() => {
  const { stage, ...rest } = props.pull
  const told = rest.handover ? stage === 'in-development' : rest.review && !pullNeedsYou(rest) && stage === 'in-review'
  const shown = told ? { ...rest, stage: null } : props.pull
  return stateWords(shown, messages.value.pullRequests, t.value.pulls)
})
useRowFocus(useTemplateRef('button'), () => props.pull.id)
</script>

<template>
  <button ref="button" type="button" class="row-button pull">
    <component :is="pull.draft ? GitPullRequestDraft : GitPullRequest" class="kind" :size="20" aria-hidden="true" />
    <span class="origin">
      <span class="truncate">{{ [pull.project, pullNumber(pull)].filter(Boolean).join(' ') }}</span>
      <AgeWord v-if="pull.quietMs !== undefined" :ms="pull.quietMs" />
    </span>
    <span class="row-title">{{ pull.title }}</span>
    <span v-if="question" class="ask">{{ question.subject }}</span>
    <TicketProgress v-if="pull.progress" :progress="pull.progress" />
    <span class="row-meta">
      <span v-if="stated && lane !== 'open'" class="status-label" :class="laneTone[lane]"
        ><span v-if="laneTone[lane]" class="status-dot" /><span :class="{ 'status-word': laneTone[lane] }">{{
          t.pulls.lanes[lane]
        }}</span></span
      >
      <span v-for="word in states" :key="word.text" :class="{ bad: word.bad }">{{ word.text }}</span>
    </span>
  </button>
</template>

<style scoped>
/* Das Zeichen steht vor allen Zeilen, der Rest beginnt an derselben Kante. */
.row-button.pull {
  position: relative;
  padding-left: 38px;
}

.kind {
  position: absolute;
  top: 13px;
  left: 8px;
  color: var(--muted);
  stroke-width: 1.75;
}

.origin {
  display: flex;
  gap: 12px;
  align-items: baseline;
  justify-content: space-between;
  color: var(--muted);
  font-size: var(--text-m);
}

.origin > :last-child:not(:first-child) {
  flex: none;
}

.ask {
  display: -webkit-box;
  margin-top: 2px;
  overflow: hidden;
  font-size: var(--text-m);
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
</style>

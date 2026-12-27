<script setup lang="ts">
/**
 * Der Folgeauftrag aus gewählten Befunden (agent-driven-interactions/31, Q45): Ziel, Zahl der gewählten und davon
 * ausgeblendeten Befunde, „Ticketentwurf prüfen“ zeigt Fassung und Diff aus allen gewählten, erst „Übernehmen“
 * schreibt. „Abbrechen“ schreibt nichts. Der Stand steht als Wort da, ein Problem als Meldung an der Vorschau. Die
 * Vorschau nennt auch die Session, an die der bestätigte Folgeauftrag als Ereignis geht.
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { TicketPick } from '../../../../shared/interactions/report-ticket'
import { useMessages } from '../../composables/use-i18n'
import { useReportTicket } from '../../composables/use-report-ticket'
import { adoptionProblemWord } from '../../interactions/adoption-view'
import { titleOf } from '../../sessions/status'
import { useSessionsStore } from '../../stores/sessions'
import DiffBody from '../ui/DiffBody.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'

const props = defineProps<{ item: FrameItem; path: string; picks: TicketPick[]; hidden: number }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.report)
const words = computed(() => messages.value.interactions.adoption)
const { phase, preview, problem, written, review, cancel, confirm } = useReportTicket(
  () => props.item,
  () => props.picks
)

const status = computed(() => {
  if (phase.value !== 'done') return undefined
  return written.value === true ? words.value.adopted : words.value.unchanged
})
const sessions = useSessionsStore()
const recipient = computed(() => {
  const session = sessions.sessions?.find((row) => row.id === props.item.sessionId)
  return messages.value.interactions.recipient(session && titleOf(session))
})
// Zeigt ein anderes Fenster den Bericht, bleiben Prüfen und Übernehmen hier gesperrt.
const elsewhere = computed(() => props.item.shownHere === false)
const shown = computed(() => (phase.value === 'review' || phase.value === 'writing' ? preview.value : undefined))
</script>

<template>
  <section class="ticket" :aria-label="t.ticket" data-test="report-ticket">
    <div class="head">
      <span class="label">{{ t.ticket }}</span>
      <code class="path" dir="ltr">{{ path }}</code>
      <span class="muted" data-test="picked-count">{{
        picks.length ? t.picked(picks.length, hidden) : t.ticketNone
      }}</span>
      <span v-if="status" class="muted" role="status" data-test="ticket-status">{{ status }}</span>
    </div>
    <p v-if="problem" class="problem" role="alert" data-test="ticket-problem">
      {{ adoptionProblemWord(problem, messages.interactions) }}
    </p>
    <LoadingNotice v-if="phase === 'loading'" :label="words.loading" />
    <template v-else-if="shown">
      <p class="muted" data-test="ticket-version">
        {{ shown.fileVersion === null ? words.draftNew(shown.version) : words.draft(shown.version) }}
      </p>
      <p class="muted" data-test="ticket-recipient">{{ recipient }}</p>
      <DiffBody
        :label="words.diff(shown.path)"
        :view="shown.diff"
        :truncated="false"
        :failure="undefined"
        :words="{ binary: '', empty: words.unchanged, truncated: '' }"
        wrap
      />
      <div class="actions">
        <button
          type="button"
          class="button quiet"
          :disabled="phase === 'writing'"
          data-test="ticket-cancel"
          @click="cancel"
        >
          {{ words.cancel }}
        </button>
        <button
          type="button"
          class="button primary"
          :disabled="phase === 'writing' || elsewhere"
          data-test="ticket-confirm"
          @click="confirm"
        >
          {{ words.confirm }}
        </button>
      </div>
    </template>
    <div v-else-if="phase !== 'writing'" class="actions">
      <button
        type="button"
        class="button"
        :disabled="!picks.length || elsewhere"
        data-test="ticket-review"
        @click="review()"
      >
        {{ t.ticketReview }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.ticket {
  display: grid;
  gap: 8px;
  min-width: 0;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  min-width: 0;
}
.label {
  font-weight: 600;
}
.path {
  overflow-wrap: anywhere;
}
.muted {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}
.problem {
  margin: 0;
  color: var(--red);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>

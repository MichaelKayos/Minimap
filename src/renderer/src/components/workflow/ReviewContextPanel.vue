<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { useReviewChatStore } from '../../stores/review-chat'
import { useMessages } from '../../composables/use-i18n'
import type { useReviewOverview } from '../../composables/use-review-overview'
import ReviewAssignment from './ReviewAssignment.vue'
import IndependentReview from './IndependentReview.vue'

const props = defineProps<{ ticket: Ticket; state: ReturnType<typeof useReviewOverview> }>()
const { scope, differences, model } = props.state
const chat = useReviewChatStore()
const t = useMessages()
const words = computed(() => t.value.workflow.review)
const verdict = computed(() => model.value.verdict)
const assignment = useTemplateRef('assignment')
const review = useTemplateRef('review')

defineExpose({ compare: () => assignment.value?.compare(), focus: () => review.value?.focus() })
</script>
<template>
  <div class="review-context">
    <ReviewAssignment ref="assignment" :ticket="ticket" :scope="scope" :differences="differences" />
    <section
      ref="review"
      tabindex="-1"
      class="verdict"
      :title="verdict ? verdict.date + ' · ' + verdict.reason : undefined"
    >
      <h2>{{ words.review }} <span v-if="verdict" :class="verdict.verdict">{{ words[verdict.verdict] }}</span></h2>
      <p>{{ verdict?.reason ?? words.noVerdict }}</p>
      <button type="button" class="button quiet open-review-chat" @click="chat.open(ticket.path)">
        {{ t.workflow.reviewChat.chat }}
      </button>
      <IndependentReview :ticket="ticket" />
    </section>
  </div>
</template>
<style scoped>
.verdict p {
  color: var(--muted);
}
.review-context {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: 22px;
}
.verdict {
  border-left: 1px solid var(--line);
  padding-left: 18px;
  align-self: start;
}
.verdict p {
  margin: 6px 0;
  line-height: 1.5;
}
.accept {
  color: var(--green);
}
.return {
  color: var(--amber);
}

@container review (max-width:670px) {
  .review-context {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
  .verdict {
    border-left: 0;
    padding: 0;
  }
}
</style>

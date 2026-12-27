<script setup lang="ts">
import { computed, useId } from 'vue'
import type { GuidePoint } from '../../workflow/guide-points'
import type { Ticket } from '../../../../shared/workflow/model'
import type { GuidedReview } from '../../composables/use-guided-review'
import { useReviewBug } from '../../composables/use-review-bug'
import { useMessages } from '../../composables/use-i18n'
import WorkflowDialog from './WorkflowDialog.vue'
import BugLinks from './BugLinks.vue'
const props = defineProps<{ ticket: Ticket; point: GuidePoint; guide: GuidedReview }>()
const { open, submit, draft, assets, busy, created, missingTitle, missingActual, failure } = useReviewBug(props)
const t = useMessages()
const words = computed(() => t.value.workflow.reviewBug)
const titleError = useId()
const actualError = useId()

const titleHint = computed(() => (missingTitle.value ? titleError : undefined))
const actualHint = computed(() => (missingActual.value ? actualError : undefined))
const disableActual = computed(() => busy.value || created.value)
const submitLabel = computed(() => (created.value ? words.value.retry : words.value.create))
const revision = computed(() => draft.value?.revision.split(':')[0]?.slice(0, 8))
</script>
<template>
  <div class="bug-actions">
    <button type="button" class="button quiet report-bug" @click="open">{{ words.report }}</button>
    <BugLinks :ticket="ticket" :point-id="point.id" />
  </div>
  <WorkflowDialog v-if="draft" :title="words.report" :busy="busy" @submit="submit" @close="draft = undefined">
    <p>
      {{ ticket.feature }} #{{ ticket.number }} · {{ draft.pointTitle }} ·
      {{ revision }}
    </p>
    <label class="field"
      ><span>{{ words.title }}</span
      ><input
        autofocus
        class="bug-title"
        v-model="draft.title"
        :disabled="created"
        maxlength="200"
        aria-required="true"
        :aria-invalid="missingTitle"
        :aria-describedby="titleHint"
      />
      <span v-if="missingTitle" :id="titleError" class="error">{{ words.required }}</span></label
    >
    <label class="field"
      ><span>{{ t.workflow.guide.observed }}</span
      ><textarea
        rows="3"
        class="bug-actual"
        v-model="draft.actual"
        :disabled="disableActual"
        maxlength="5000"
        aria-required="true"
        :aria-invalid="missingActual"
        :aria-describedby="actualHint"
      />
      <span v-if="missingActual" :id="actualError" class="error">{{ words.required }}</span></label
    >
    <label class="field"
      ><span>{{ t.workflow.guide.expected }}</span
      ><textarea v-model="draft.expected" :disabled="created" maxlength="50000" />
    </label>
    <label class="field"
      ><span>{{ words.steps }}</span><textarea v-model="draft.steps" :disabled="created" maxlength="5000" />
    </label>
    <ul v-if="assets.length">
      <li v-for="asset in assets" :key="asset.id">{{ asset.name }}</li>
    </ul>
    <p v-if="failure" role="alert" class="error">{{ words.reason[failure] }}</p>
    <template #actions>
      <button type="button" class="button quiet" :disabled="busy" @click="draft = undefined">
        {{ t.workflow.cancel }}
      </button>
      <button type="submit" class="button primary" :disabled="busy">{{ submitLabel }}</button>
    </template>
  </WorkflowDialog>
</template>
<style scoped>
.bug-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}
.error {
  color: var(--red);
}
p,
li {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>

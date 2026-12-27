<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { GuidePoint } from '../../workflow/guide-points'
import type { GuidedReview } from '../../composables/use-guided-review'
import type { RepeatChecks } from '../../composables/use-repeat-checks'
import type { ReviewContext } from '../../composables/use-review-actions'
import { reviewFiles } from '../../git-bar/review-files'
import ReviewCheckActions from './ReviewCheckActions.vue'
import { useReviewChatStore } from '../../stores/review-chat'
import ReviewWaiting from './ReviewWaiting.vue'
import ReviewNoteEditor from './ReviewNoteEditor.vue'

const props = defineProps<{ point: GuidePoint; context: ReviewContext; guide: GuidedReview; repeats: RepeatChecks }>()
defineEmits<{ details: []; inspect: [] }>()
const t = useMessages()
const chats = useReviewChatStore()
const words = computed(() => t.value.workflow.guide)
const notes = computed(() => props.context.notes)
const editing = computed(() => {
  const editor = notes.value.editor
  return (
    editor &&
    editor.revision === props.point.revision &&
    'key' in editor.anchor &&
    editor.anchor.key === props.point.anchor.key
  )
})
const links = computed(() => {
  const { point, context } = props
  if (point.extra) return [point.extra]
  if (!context.changes.details) return []
  const text = [point.expected, point.observed].join(' ')
  return reviewFiles(context.changes.details).filter((file) => text.includes(file.path))
})
const observed = computed(() =>
  props.guide.mark(props.point) === 'confirmed' ? words.value.human : props.point.observed
)
</script>
<template>
  <dl>
    <dt>{{ words.expected }}</dt>
    <dd>{{ point.expected }}</dd>
    <dt>{{ words.observed }}</dt>
    <dd>
      {{ observed }}
      <span v-if="point.row && !point.row.criterion.checked"> · {{ t.workflow.review.openItem }}</span>
      <span v-for="(e, i) in point.row?.evidence" :key="i" class="source"
        >{{ t.workflow.review.source[e.source] }} · {{ t.workflow.review.outcome[e.outcome] }} ·
        {{ t.workflow.board.reviewDecision[e.status] }} <code>{{ e.commit?.slice(0, 8) }}</code></span
      >
    </dd>
  </dl>
  <ReviewWaiting
    v-if="point.reason === 'question'"
    :path="context.ticket.path"
    @open="chats.open(context.ticket.path, $event)"
  />
  <div class="tools">
    <ReviewCheckActions v-if="point.row" :row="point.row" :repeats="repeats" />
    <button
      v-for="file in links"
      :key="file.path + file.source"
      class="button quiet"
      type="button"
      @click="guide.openDiff(file)"
    >
      {{ file.path }}
    </button>
    <button
      v-if="point.extra && context.extras"
      class="button quiet"
      :disabled="!context.extras.ready || !!context.extras.busy"
      type="button"
      @click="context.extras.choose(point.extra, 'accept')"
    >
      {{ t.workflow.extraChanges.allow }}
    </button>
    <button v-else-if="point.id === 'stand'" class="button quiet" type="button" @click="$emit('inspect')">
      {{ t.workflow.review.showCriteria }}
    </button>
    <button v-else-if="!point.row" class="button quiet" type="button" @click="$emit('details')">
      {{ words.details }}
    </button>
    <button class="button quiet point-note" type="button" @click="notes.open(point.anchor, point.revision)">
      {{ words.note }}
    </button>
  </div>
  <ReviewNoteEditor v-if="editing" :model="notes" />
  <p v-if="guide.objection(point)" class="objection">{{ guide.objection(point)?.text }}</p>
</template>
<style scoped>
dl {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  align-items: baseline;
  gap: 14px 22px;
  background: var(--surface);
  padding: 18px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  margin: 0;
}
dt,
.source {
  color: var(--muted);
  font-size: var(--text-m);
}
dd,
.objection {
  margin: 0;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.source {
  display: block;
}
.tools {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin: 14px 0 22px;
}
.tools button {
  min-width: 0;
  white-space: normal;
  overflow-wrap: anywhere;
}
.objection {
  color: var(--red);
}
@container review (max-width:620px) {
  dl {
    grid-template-columns: minmax(0, 1fr);
    gap: 5px;
    padding: 12px;
  }
  dd + dt {
    margin-top: 8px;
  }
}
</style>

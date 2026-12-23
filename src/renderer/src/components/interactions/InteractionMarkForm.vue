<script setup lang="ts">
/**
 * Eine Markierung anlegen (agent-driven-interactions/18, bedienung.md „Prüfen und überarbeiten“): der Bereich (ganze
 * Seite, ein Abschnitt des Bausteins oder auf einer Custom-Seite eine Stelle ihres eingefrorenen Bilds) und der
 * Kommentar. Erst „Feedback senden“ ergibt die Markierung der gezeigten Fassung; vorher bleibt alles lokal.
 */
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { OWN_ANSWER_MAX } from '../../../../shared/contract/interactions'
import type { AnnotationAnchor } from '../../../../shared/interactions/annotations'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import { markTargetsOf } from '../../interactions/feedback-view'
import { problemWordOf } from '../../interactions/frame-words'
import { useInteractionFeedbackStore } from '../../stores/interaction-feedback'
import InteractionMarkPage from './InteractionMarkPage.vue'

type Point = Extract<AnnotationAnchor, { kind: 'point' }>

const props = defineProps<{ item: FrameItem }>()
const emit = defineEmits<{ done: [] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.feedback)
const feedback = useInteractionFeedbackStore()
const targets = computed(() => markTargetsOf(props.item))
/** Eine Custom-Seite: Abschnitte kennt der Rahmen nicht, eine Stelle wählt der Nutzer auf ihrem Bild. */
const custom = computed(() => !props.item.block)
const place = ref('page')
const point = shallowRef<Point>()
const picking = ref(false)
const comment = ref('')
const field = useTemplateRef('field')
const problem = computed(() => feedback.problems[props.item.interactionId])
const busy = computed(() => feedback.sending === props.item.interactionId)

// Eine neue Fassung: Ort und Stelle gehören zur alten, der Kommentar bleibt.
watch(
  () => props.item.version,
  () => {
    place.value = 'page'
    point.value = undefined
  }
)

const anchor = computed((): AnnotationAnchor | undefined => {
  if (place.value === 'page') return { kind: 'page' }
  if (place.value === 'point') return point.value
  return { kind: 'section', sectionId: place.value }
})
const canSend = computed(() => !busy.value && anchor.value !== undefined && comment.value.trim() !== '')

function picked(chosen: Point): void {
  point.value = chosen
  place.value = 'point'
  picking.value = false
  field.value?.focus()
}

async function send(): Promise<void> {
  if (!canSend.value || !anchor.value) return
  if (await feedback.annotate(props.item, anchor.value, comment.value.trim())) {
    comment.value = ''
    emit('done')
  }
}
</script>

<template>
  <form class="mark-form" data-test="mark-form" @submit.prevent="send" @keydown.esc.prevent="emit('done')">
    <h3 class="mark-title">{{ words.markHeading(item.version) }}</h3>
    <div class="row">
      <label class="row">
        <span>{{ words.place }}</span>
        <select v-model="place" data-test="mark-place">
          <option value="page">{{ words.wholePage }}</option>
          <option v-for="target in targets" :key="target.id" :value="target.id">{{ target.label }}</option>
          <option v-if="point" value="point">{{ words.point(point.x, point.y) }}</option>
        </select>
      </label>
      <button v-if="custom" type="button" class="button quiet small" data-test="mark-on-page" @click="picking = true">
        {{ words.onPage }}
      </button>
    </div>
    <label class="column">
      <span>{{ words.comment }}</span>
      <textarea ref="field" v-model="comment" rows="2" :maxlength="OWN_ANSWER_MAX" data-test="mark-comment" />
    </label>
    <p v-if="problem" class="problem" role="alert">{{ problemWordOf(problem, t.interactions) }}</p>
    <div class="actions">
      <button type="button" class="button quiet" @click="emit('done')">{{ words.cancel }}</button>
      <button type="submit" class="button primary" :disabled="!canSend" data-test="mark-send">{{ words.send }}</button>
    </div>
    <InteractionMarkPage v-if="picking" :item="item" @picked="picked" @close="picking = false" />
  </form>
</template>

<style scoped>
.mark-form {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.mark-title {
  margin: 0;
  font-size: var(--text-m, inherit);
}

.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
}

.column {
  display: grid;
  gap: 4px;
}

textarea {
  width: 100%;
  box-sizing: border-box;
  resize: vertical;
}

.problem {
  margin: 0;
  color: var(--red);
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>

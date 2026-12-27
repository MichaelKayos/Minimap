<script setup lang="ts">
/**
 * Eine Stelle auf einer Custom-Seite wählen, ohne ihre Mithilfe (agent-driven-interactions/18, Q21): Der Rahmen friert
 * die Seite ein, verbirgt sie und zeigt ihr Bild in einem Dialog der App. Darüber stehen die Markierungen der gezeigten
 * Fassung als Punkte; ein Klick setzt die neue Stelle. Die Seite bekommt keine Eingabe. Beim Schließen taut sie auf.
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import type { AnnotationAnchor } from '../../../../shared/interactions/annotations'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import { pointOnImage, pointPercent } from '../../interactions/feedback-view'
import { useInteractionFeedbackStore } from '../../stores/interaction-feedback'
import LoadingNotice from '../ui/LoadingNotice.vue'
import ModalDialog from '../ui/ModalDialog.vue'

type Point = Extract<AnnotationAnchor, { kind: 'point' }>

const props = defineProps<{ item: FrameItem }>()
const emit = defineEmits<{ picked: [point: Point]; close: [] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.feedback)
const feedback = useInteractionFeedbackStore()
const image = shallowRef<string>()
const viewport = shallowRef<{ width: number; height: number }>()
const failed = ref(false)
const chosen = shallowRef<Point>()
let alive = true

/** Die Stellen der gezeigten Fassung als Punkte über dem Bild; frühere Fassungen haben ein anderes Bild. */
const shown = computed(() =>
  (props.item.annotations ?? []).flatMap((one) =>
    one.version === props.item.version && one.anchor.kind === 'point' ? [{ id: one.eventId, at: one.anchor }] : []
  )
)

onMounted(async () => {
  const frozen = await feedback.freeze(props.item.interactionId)
  // Schon geschlossen: Das Auftauen kam vor dem Einfrieren an, darum hier noch einmal.
  if (!alive) return feedback.thaw(props.item.interactionId)
  if ('reason' in frozen) {
    failed.value = true
    return
  }
  viewport.value = frozen.viewport
  image.value = URL.createObjectURL(new Blob([frozen.jpeg.slice()], { type: 'image/jpeg' }))
})

onBeforeUnmount(() => {
  alive = false
  if (image.value) URL.revokeObjectURL(image.value)
  feedback.thaw(props.item.interactionId)
})

function pick(event: MouseEvent): void {
  const target = event.currentTarget
  if (!(target instanceof HTMLElement) || !viewport.value) return
  const box = target.getBoundingClientRect()
  const offset = { x: event.clientX - box.left, y: event.clientY - box.top }
  chosen.value = pointOnImage(offset, { width: box.width, height: box.height }, viewport.value)
}

function confirm(): void {
  if (chosen.value) emit('picked', chosen.value)
}
</script>

<template>
  <ModalDialog class="modal-dialog mark-page" :aria-label="words.pickPoint" return-focus @close="emit('close')">
    <h2 class="mark-title">{{ words.markHeading(item.version) }}</h2>
    <p v-if="failed" class="problem" role="alert">{{ words.frozenFailed }}</p>
    <LoadingNotice v-else-if="!image" :label="words.pageImage" />
    <div v-else class="page-image" data-test="page-image" @click="pick">
      <img :src="image" :alt="words.pageImage" draggable="false" />
      <span v-for="dot in shown" :key="dot.id" class="dot" aria-hidden="true" :style="pointPercent(dot.at)" />
      <span v-if="chosen" class="dot chosen" aria-hidden="true" :style="pointPercent(chosen)" />
    </div>
    <p v-if="chosen" class="chosen-word" role="status">{{ words.point(chosen.x, chosen.y) }}</p>
    <div class="actions">
      <button type="button" class="button quiet" @click="emit('close')">{{ words.cancel }}</button>
      <button type="button" class="button primary" :disabled="!chosen" data-test="pick-point" @click="confirm">
        {{ words.pickPoint }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
.mark-page {
  display: grid;
  gap: 10px;
  max-width: min(960px, 92vw);
}

.mark-title {
  margin: 0;
  font-size: var(--text-l);
}

.page-image {
  position: relative;
  cursor: crosshair;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow: hidden;
}

.page-image img {
  display: block;
  width: 100%;
  height: auto;
}

.dot {
  position: absolute;
  width: 14px;
  height: 14px;
  margin: -7px 0 0 -7px;
  border: 2px solid var(--surface);
  border-radius: 50%;
  background: var(--muted);
}

.dot.chosen {
  background: var(--accent);
}

.chosen-word,
.problem {
  margin: 0;
}

.problem {
  color: var(--red);
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>

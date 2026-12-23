<script setup lang="ts">
/**
 * Eine Bildmarkierung im Quiz (agent-driven-interactions/39): das Bild aus dem Projekt über den geprüften Lesepfad
 * (`preview.documentImage`) und darunter die beschrifteten Bereiche als Kontrollkästchen. Die Liste ist die
 * Textalternative und der Weg ohne Zeigegerät; ein Klick ins Bild schaltet den Bereich unter dem Punkt um. Fehlt das
 * Bild, bleibt die Aufgabe über die Liste lösbar.
 */
import { computed, onMounted } from 'vue'
import type { QuizFrameTask } from '../../../../shared/interactions/quick/quiz'
import { useMessages } from '../../composables/use-i18n'
import { useNativeMedia } from '../../composables/use-native-media'
import { regionAt, toggledId } from '../../interactions/quiz-kinds-view'
import type { QuizValue } from '../../interactions/quiz-view'

const props = defineProps<{
  task: QuizFrameTask
  value?: QuizValue | undefined
  disabled?: boolean
  errorId?: string | undefined
}>()
const emit = defineEmits<{ answer: [value: QuizValue | null] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.quizKinds)
const { still, load } = useNativeMedia(() => props.task.image?.path)
onMounted(() => void load())

const order = computed(() => (props.task.options ?? []).map((option) => option.id))
const chosen = computed(() => (Array.isArray(props.value) ? props.value : []))
const marked = computed(() => (props.task.regions ?? []).filter((region) => chosen.value.includes(region.id)))

function toggle(id: string): void {
  if (props.disabled) return
  const next = toggledId(chosen.value, id, order.value)
  emit('answer', next.length ? next : null)
}

/** Ein Klick ins Bild: der Bereich unter dem Punkt in Tausendsteln des Bildes. */
function pointed(event: MouseEvent): void {
  if (!(event.currentTarget instanceof HTMLElement)) return
  const box = event.currentTarget.getBoundingClientRect()
  if (!box.width || !box.height) return
  const x = Math.round(((event.clientX - box.left) / box.width) * 1_000)
  const y = Math.round(((event.clientY - box.top) / box.height) * 1_000)
  const id = regionAt(props.task.regions ?? [], x, y)
  if (id) toggle(id)
}

const placed = (region: { x: number; y: number; width: number; height: number }) => ({
  left: `${region.x / 10}%`,
  top: `${region.y / 10}%`,
  width: `${region.width / 10}%`,
  height: `${region.height / 10}%`
})
</script>

<template>
  <div class="quiz-hotspot">
    <figure v-if="task.image" class="figure">
      <div v-if="still.phase === 'ready'" class="canvas" data-test="quiz-image" @click="pointed">
        <img :src="still.url" :alt="task.image.alt" draggable="false" />
        <span v-for="region in marked" :key="region.id" class="mark" :style="placed(region)" aria-hidden="true" />
      </div>
      <figcaption v-else class="quiet" role="status">
        {{ still.phase === 'failed' ? words.imageMissing : words.imageLoading }} ·
        <span dir="auto">{{ task.image.alt }}</span>
      </figcaption>
    </figure>
    <fieldset class="regions" :disabled="disabled" :aria-describedby="errorId" data-test="quiz-answer">
      <legend class="visually-hidden">{{ words.regions }}</legend>
      <label
        v-for="option in task.options ?? []"
        :key="option.id"
        class="option"
        :class="{ chosen: chosen.includes(option.id) }"
      >
        <input type="checkbox" :value="option.id" :checked="chosen.includes(option.id)" @change="toggle(option.id)" />
        <span dir="auto">{{ option.label }}</span>
      </label>
    </fieldset>
  </div>
</template>

<style scoped>
.quiz-hotspot {
  display: grid;
  gap: 10px;
}

.figure {
  margin: 0;
}

.canvas {
  position: relative;
  display: inline-block;
  max-width: 100%;
  cursor: crosshair;
}

.canvas img {
  display: block;
  max-width: 100%;
  height: auto;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.mark {
  position: absolute;
  box-sizing: border-box;
  border: 3px solid var(--accent);
  border-radius: var(--radius-m);
  background: var(--selected);
  opacity: 0.6;
  pointer-events: none;
}

.quiet {
  color: var(--muted);
}

.regions {
  display: grid;
  gap: 6px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.option {
  display: flex;
  align-items: start;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
  overflow-wrap: anywhere;
}

.option.chosen {
  border-color: var(--line-accent);
  background: var(--selected);
}

.option input {
  margin: 2px 0 0;
}
</style>

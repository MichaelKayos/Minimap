<script setup lang="ts">
import { computed, ref, useTemplateRef, watchEffect } from 'vue'
import { useVisualReviewStore } from '../../stores/visual-review'
import { useMessages } from '../../composables/use-i18n'
import { useTicketNotes } from '../../composables/use-ticket-notes'
import ReviewNoteEditor from '../workflow/ReviewNoteEditor.vue'
const review = useVisualReviewStore()
const notes = useTicketNotes(() => review.target?.ticket)
const t = useMessages()
const words = computed(() => t.value.workflow.review.visual)
const modes = ['side', 'overlay', 'difference'] as const
const mode = ref<(typeof modes)[number]>('side')
const split = ref(50)
const left = useTemplateRef('left')
const right = useTemplateRef('right')
const controls = useTemplateRef('controls')
function move(index: number, delta: number) {
  const next = (index + delta + modes.length) % modes.length
  mode.value = modes[next]!
  controls.value?.[next]?.focus()
}
function draw(canvas: HTMLCanvasElement | null, pixels: Uint8ClampedArray, width: number, height: number) {
  if (!canvas) return
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')?.putImageData(new ImageData(pixels.slice(), width, height), 0, 0)
}
watchEffect(() => {
  const pair = review.pair
  if (!pair) return
  const { before, after, mask } = pair
  draw(left.value, before.pixels, before.width, before.height)
  draw(right.value, mode.value === 'difference' ? mask : after.pixels, after.width, after.height)
})
</script>
<template>
  <section class="comparison" v-if="review.pair && review.target" :aria-label="words.compare">
    <div class="tools">
      <button
        v-for="(name, index) in modes"
        ref="controls"
        :key="name"
        class="button"
        type="button"
        :aria-pressed="mode === name"
        @click="mode = name"
        @keydown.left.prevent="move(index, -1)"
        @keydown.right.prevent="move(index, 1)"
        @keydown.esc.stop.prevent="review.back()"
      >
        {{ words[name] }}
      </button>
      <span>{{ review.pair.after.width }} × {{ review.pair.after.height }}</span>
      <span role="status">{{ words.pixels(review.pair.changed) }}</span>
      <button
        v-if="review.pair.anchor"
        type="button"
        class="button"
        @click="notes.open(review.pair.anchor, review.target.revision)"
      >
        {{ words.note }}
      </button>
    </div>
    <ReviewNoteEditor :model="notes" />
    <div class="legend">
      <span>{{ words.design }} · {{ review.target.hash.slice(0, 8) }}</span
      ><span>{{ words.result }} · {{ review.target.revision.slice(0, 8) }}</span>
    </div>
    <input v-if="mode === 'overlay'" :aria-label="words.split" type="range" min="0" max="100" v-model.number="split" />
    <div class="frames" :class="mode">
      <canvas ref="left" :aria-label="words.design" v-show="mode !== 'difference'" />
      <canvas
        ref="right"
        :aria-label="words.result"
        :style="mode === 'overlay' ? { clipPath: 'inset(0 0 0 ' + split + '%)' } : {}"
      />
      <i v-if="mode === 'overlay'" :style="{ left: split + '%' }" />
    </div>
  </section>
</template>
<style scoped>
.comparison {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 16px;
}
.tools,
.legend {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.legend {
  justify-content: space-between;
  margin: 12px 0;
  font-size: var(--text-s);
  color: var(--muted);
}
.tools [aria-pressed='true'] {
  color: var(--accent);
  border-color: var(--accent);
}
.frames {
  display: grid;
  position: relative;
  grid-template-columns: minmax(0, 1fr);
}
.frames.side {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
canvas,
input {
  display: block;
  width: 100%;
  margin: 0;
}
.overlay canvas {
  grid-area: 1/1;
}
i {
  position: absolute;
  inset-block: 0;
  border-left: 2px solid var(--accent);
}
</style>

<script setup lang="ts">
import { computed, ref, useTemplateRef, watchPostEffect } from 'vue'
import { api } from '../../app/api'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import { currentLocale } from '../../composables/use-i18n'
import { formatElapsed } from './run-time'
import { formatUsd } from '../../costs/format'
import { timings, metrics } from '../../../../shared/harness/metrics'
import type { Turn } from '../../../../shared/harness/turns'
const props = defineProps<{ turn: Turn }>()
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const ready = ref(false)
const notice = ref('')
function elapsed(n?: number) {
  return n == null ? c.value.unknown : formatElapsed(n, currentLocale(), c.value)
}
/** Nur lokalisierte Beschriftungen, geschlossene Zustände und numerische Felder gelangen in den Bericht. */
function paint(ctx: CanvasRenderingContext2D) {
  const t = props.turn
  const m = metrics(t)
  const timing = timings(t)
  const style = getComputedStyle(ctx.canvas)
  const color = (key: string) => style.getPropertyValue('--' + key).trim()
  function box(x: number, y: number, width: number, height: number, shade: string) {
    ctx.fillStyle = color(shade)
    ctx.fillRect(x, y, width, height)
  }
  function label(text: string, x: number, y: number, large = false, max = 295) {
    ctx.font = (large ? '600 32px ' : '22px ') + style.fontFamily
    ctx.fillStyle = color(large ? 'text' : 'muted')
    ctx.fillText(text, x, y, max)
  }
  box(0, 0, 1080, 620, 'surface')
  label(c.value.runTitle, 44, 62, true, 680)
  label(c.value[t.status], 765, 62)
  box(44, 91, 992, 2, 'line')
  const numbers = [
    [c.value.duration, elapsed(m.elapsed)],
    [c.value.cost, t.costUSD == null ? c.value.unknown : formatUsd(t.costUSD)],
    [c.value.files, String(m.files)],
    [c.value.tools, String(m.tools)],
    [c.value.failures, String(m.failed)],
    [c.value.tokens, tokenText(t)]
  ] as const
  numbers.forEach(([key, value], i) => {
    const x = 44 + (i % 3) * 342,
      y = 142 + Math.floor(i / 3) * 102
    label(key, x, y)
    label(value, x, y + 41, true)
  })
  box(44, 325, 992, 2, 'line')
  const bands = [
    [c.value.calls, timing.model, 'stage-violet'],
    [c.value.toolTime, timing.tools, 'stage-teal'],
    [c.value.wait, timing.wait, 'accent']
  ] as const
  bands.forEach(([key, n, shade], i) => {
    const y = 390 + i * 70
    label(key, 44, y)
    box(360, y - 14, 454, 10, 'line')
    if (n && m.elapsed) box(360, y - 14, 454 * Math.min(1, n / m.elapsed), 10, shade)
    label(elapsed(n), 842, y, false, 194)
  })
  label(c.value.spanNote, 44, 587, false, 992)
}
function tokenText(t: Turn) {
  if (t.inputTokens == null || t.outputTokens == null) return c.value.unknown
  return (t.inputTokens + t.outputTokens).toLocaleString(currentLocale())
}
watchPostEffect(() => {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx) return
  paint(ctx)
  ready.value = true
})
async function copy() {
  const el = canvas.value
  if (!el) return
  try {
    const png = await new Promise<Blob | null>((resolve) => el.toBlob(resolve, 'image/png'))
    const result = png && (await api.clipboard.writeImage(new Uint8Array(await png.arrayBuffer())))
    notice.value = result?.ok ? c.value.copied : c.value.copyFailed
  } catch {
    notice.value = c.value.copyFailed
  }
}
</script>
<template>
  <canvas v-show="ready" ref="canvas" width="1080" height="620" :aria-label="c.runTitle" role="img"></canvas>
  <button v-if="ready" class="button small" @click="copy">{{ c.copyImage }}</button
  ><span role="status">{{ notice }}</span>
</template>
<style scoped>
canvas {
  width: 100%;
  height: auto;
  display: block;
  margin: 10px 0;
  border: 1px solid var(--line);
  box-sizing: border-box;
}
</style>

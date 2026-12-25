<script setup lang="ts">
import { computed, ref } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import type { Turn } from '../../../../shared/harness/turns'
import { metrics, timings } from '../../../../shared/harness/metrics'
import { api } from '../../app/api'
import { formatUsd } from '../../costs/format'
import ReportImage from './ReportImage.vue'
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
const props = defineProps<{ turn: Turn }>()
const notice = ref('')
const report = computed(() => {
  const t = props.turn
  const m = metrics(t)
  const time = timings(t)
  const ms = (n?: number) => (n == null ? c.value.unknown : n + ' ' + c.value.ms)
  const rows = [
    [c.value.outcome, c.value[t.status]],
    [c.value.duration, ms(m.elapsed)],
    [c.value.calls, ms(time.model)],
    [c.value.toolTime, ms(time.tools)],
    [c.value.wait, ms(time.wait)],
    [c.value.tools, m.tools],
    [c.value.failures, m.failed],
    [c.value.files, m.files],
    [c.value.added, m.added],
    [c.value.removed, m.removed],
    [c.value.input + ' · ' + c.value.tokens, t.inputTokens],
    [c.value.output + ' · ' + c.value.tokens, t.outputTokens],
    [c.value.reported, t.costUSD == null ? null : formatUsd(t.costUSD)]
  ]
  return [
    '## ' + c.value.runTitle,
    '',
    ...rows.map(([key, val]) => '- ' + key + ' · ' + (val ?? c.value.unknown))
  ].join('\n')
})
async function copy() {
  const result = await api.clipboard.writeText(report.value).catch(() => undefined)
  notice.value = result?.ok ? c.value.copied : c.value.copyFailed
}
</script>
<template>
  <section>
    <p>{{ c.reportHint }}</p>
    <ReportImage :turn="turn" />
    <button class="button small" @click="copy">{{ c.copy }}</button>
    <span role="status">{{ notice }}</span>
    <pre>{{ report }}</pre>
  </section>
</template>
<style scoped>
pre {
  user-select: text;
  white-space: pre-wrap;
  background: var(--inset);
  padding: 16px;
  font: inherit;
}
span {
  margin-left: 8px;
}
</style>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useInboxDiagnosis } from '../../stores/inbox-diagnosis'
import ModalDialog from '../ui/ModalDialog.vue'
import type { DiagnosisAction } from '../../../../shared/agent-inbox/diagnosis'

const messages = useMessages()
const text = computed(() => messages.value.inboxDiagnosis)
const diagnosis = useInboxDiagnosis()
const { busy, failed, report } = storeToRefs(diagnosis)
const preview = ref('')
const copied = ref<boolean>()
const counts = ['threads', 'agents', 'messages'] as const
const states = ['access', 'pending', 'orphaned', 'failed', 'uncertain'] as const
const actions = ['reconcile', 'rebuild', 'export'] as const
const status = computed(() =>
  report.value?.invalid ? text.value.invalid + ' · ' + report.value.invalid : text.value.healthy
)
const result = computed(() => {
  const action = report.value?.operation
  return action && action !== 'check' && action !== 'export' ? text.value.result[action] : undefined
})
/** „Unbekannt“ braucht niemanden: gedämpft statt bernsteinfarben (DESIGN.md, The Colour Is State; app-rahmen/87). */
const providerTone = computed(() => {
  const provider = report.value?.provider
  if (provider === 'unknown') return 'muted'
  return provider === 'signed-in' ? undefined : 'warning'
})
const copyStatus = computed(() =>
  copied.value === undefined ? undefined : copied.value ? text.value.copied : text.value.copyFailed
)
const totals = computed(() => {
  const data = report.value
  return data ? counts.map((name) => ({ name, value: data[name] })) : []
})
const rows = computed(() => {
  const data = report.value
  if (!data) return []
  return states.map((name) => ({ name, value: name === 'access' ? data.connections : data[name] }))
})

async function run(action: DiagnosisAction) {
  await diagnosis.run(action)
  if (action === 'export' && report.value?.operation === 'export') {
    copied.value = undefined
    preview.value = JSON.stringify(report.value, null, 2)
  }
}
async function copy() {
  copied.value = await api.clipboard
    .writeText(preview.value)
    .then((result) => result.ok)
    .catch(() => false)
}
onMounted(() => run('check'))
</script>

<template>
  <section class="inbox-diagnosis" :aria-busy="busy">
    <h2>{{ text.files }}</h2>
    <div v-for="item in totals" :key="item.name" class="control-row row">
      {{ text[item.name] }}<span>{{ item.value }}</span>
    </div>
    <div class="control-row row">
      <span v-if="failed" role="alert">{{ text.unavailable }}</span>
      <span v-else-if="report" :class="{ warning: report.invalid }">{{ status }}</span>
      <button class="button" type="button" :disabled="busy" @click="run('check')">{{ text.check }}</button>
    </div>
    <template v-if="report">
      <h2>{{ text.status }}</h2>
      <div class="control-row row">
        {{ text.provider }}<span :class="providerTone">{{ text.auth[report.provider] }}</span>
      </div>
      <div v-for="{ name, value } in rows" :key="name" class="control-row row">
        {{ text[name] }}<span>{{ value }}</span>
      </div>
      <div class="control-row row">
        {{ text.journal
        }}<span :class="{ warning: report.journal !== 'healthy' }">{{ text.health[report.journal] }}</span>
      </div>
      <details>
        <summary>{{ text.records }}</summary>
        <div v-for="(count, name) in report.records" :key="name" class="control-row row">
          {{ text.events[name] }}<span>{{ count }}</span>
        </div>
      </details>
      <h2>{{ text.recovery }}</h2>
      <div class="control-row choices">
        <button
          v-for="action in actions"
          :key="action"
          :data-action="action"
          type="button"
          class="button"
          :disabled="busy"
          @click="run(action)"
        >
          {{ text[action] }}
        </button>
      </div>
      <output v-if="result" role="status">{{ result }}</output>
    </template>
    <ModalDialog
      v-if="preview"
      class="modal-dialog inbox-diagnosis-dialog"
      aria-labelledby="diagnosis-title"
      return-focus
      @close="preview = ''"
    >
      <h1 id="diagnosis-title">{{ text.result.export }}</h1>
      <pre>{{ preview }}</pre>
      <div class="control-row choices">
        <span v-if="copyStatus" role="status">{{ copyStatus }}</span>
        <button class="button" type="button" @click="preview = ''">{{ text.close }}</button>
        <button class="button primary" type="button" @click="copy">{{ text.copy }}</button>
      </div>
    </ModalDialog>
  </section>
</template>

<style scoped>
.inbox-diagnosis {
  max-width: 690px;
}
.row {
  justify-content: space-between;
  padding: 9px 0;
  border-bottom: 1px solid var(--line);
  font-variant-numeric: tabular-nums;
}
.warning {
  color: var(--amber);
}
.muted {
  color: var(--muted);
}
summary {
  cursor: pointer;
  padding: 10px 0;
}
output {
  display: block;
  color: var(--muted);
  margin-top: 12px;
}
.inbox-diagnosis-dialog {
  width: min(480px, calc(100vw - 24px));
  padding: 16px;
}
h1 {
  font-size: var(--text-l);
  margin: 0;
}
pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
  background: var(--inset);
  padding: 12px;
  font: var(--text-s)/1.6 var(--mono);
  max-height: 55vh;
  overflow: auto;
}
.inbox-diagnosis-dialog .choices {
  justify-content: flex-end;
}
</style>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { targets } from '../../../../shared/provider-settings'
import { providerReport, protocolLabel, recovery } from '../../sessions/provider-diagnostics'
import { useProviderSettingsStore } from '../../stores/provider-settings'
import { useStartupStore } from '../../stores/startup'

const t = useMessages()
const words = computed(() => t.value.providerSettings)
const store = useProviderSettingsStore()
const startup = useStartupStore()
const pending = ref(false)
const preview = ref(false)
const report = shallowRef<ReturnType<typeof providerReport>>()
const previous = shallowRef<ReturnType<typeof providerReport>>()

async function inspect() {
  if (pending.value) return
  preview.value = false
  pending.value = true
  const start = performance.now()
  try {
    const [cli, codexRuntime, claudeRuntime] = await Promise.all([
      store.inspectCli(),
      store.inspectRuntime(targets.chat.instanceId),
      store.inspectRuntime(targets.claudeChat.instanceId)
    ])
    previous.value = report.value
    report.value = providerReport({
      codexRuntime,
      claudeRuntime,
      platform: api.host.id,
      claude: startup.claude,
      preferences: store.current,
      cli,
      connection: store.connection,
      capabilities: store.capabilities,
      version: store.version,
      duration: performance.now() - start
    })
  } finally {
    pending.value = false
  }
}

type Report = ReturnType<typeof providerReport>
const summary = computed(() => {
  const result = report.value
  if (!result) return []
  const labels = words.value
  function status(value: Report['chat'] | Report['folder']) {
    if (value === 'ready') return labels.installed
    if (value === 'unchecked') return labels.idle
    if (value === 'read-only') return labels.readOnly
    if (value === 'trusted') return labels.trusted
    if (value === 'inherited') return labels.inherit
    return labels[recovery(value)]
  }
  return [
    [labels.background, status(result.claude)],
    [labels.program, status(result.cli)],
    [
      labels.claudeChat + ' · ' + (result.claudeRuntime.version ?? labels.unknown),
      labels[protocolLabel(result.claudeRuntime)]
    ],
    [labels.chat + ' · ' + (result.codexRuntime.version ?? labels.unknown), labels[protocolLabel(result.codexRuntime)]],
    [labels.chat, status(result.chat)],
    [labels.capabilities, status(result.capabilities)],
    [labels.trust, status(result.folder)]
  ]
})
const text = computed(() => JSON.stringify({ previous: previous.value, current: report.value }, null, 2))
</script>

<template>
  <details>
    <summary>{{ words.diagnostics }}</summary>
    <p>{{ words.localNote }}</p>
    <button class="button inspect" type="button" :disabled="pending" @click="inspect">
      {{ pending ? words.waiting : words.inspect }}
    </button>
    <template v-if="report">
      <dl role="status">
        <div v-for="[key, value] in summary" :key="key">
          <dt>{{ key }}</dt>
          <dd>{{ value }}</dd>
        </div>
      </dl>
      <button class="button quiet preview" type="button" :aria-expanded="preview" @click="preview = !preview">
        {{ preview ? words.hidePreview : words.preview }}
      </button>
      <template v-if="preview">
        <p>{{ words.privateNote }}</p>
        <pre>{{ text }}</pre>
      </template>
    </template>
  </details>
</template>

<style scoped>
summary {
  cursor: pointer;
}
p,
dd {
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.45;
}
dl {
  display: grid;
  gap: 8px;
}
dd {
  margin: 2px 0 0;
}
pre {
  max-height: 14rem;
  overflow: auto;
  user-select: text;
  background: var(--surface);
  padding: 8px;
}
</style>

<script setup lang="ts">
import { computed, useId } from 'vue'
import { providerOfInstance } from '../../../../shared/accounts/instance'
import type { QuotaWindow } from '../../../../shared/provider-quota'
import { targets } from '../../../../shared/provider-settings'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useProviderQuota } from '../../composables/use-provider-quota'
import { quotaPeriod } from '../../settings/accounts'
import ProviderQuotaDetails from './ProviderQuotaDetails.vue'
import NativeProviderMark from '../sessions/NativeProviderMark.vue'

const { data, names, failed, pending, refresh } = useProviderQuota()
const messages = useMessages()
const words = computed(() => messages.value.providerSettings)
const t = computed(() => words.value.quotaPanel)
const id = useId()
const period = (minutes: number) => quotaPeriod(t.value, minutes)
function percent(item: QuotaWindow) {
  return new Intl.NumberFormat(currentLocale(), { style: 'percent', maximumFractionDigits: 1 }).format(item.used / 100)
}
function date(time: number) {
  return new Intl.DateTimeFormat(currentLocale(), {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  }).format(time)
}
function detail(item: QuotaWindow) {
  return {
    ...item,
    period: period(item.minutes),
    reset: item.resetsAt ? t.value.reset(date(item.resetsAt)) : '',
    reported: t.value.reported(date(item.reportedAt)),
    consumption: t.value.used(percent(item))
  }
}
function indicator(highest: QuotaWindow | undefined, loading: boolean) {
  if (highest) return percent(highest)
  return loading ? '…' : '—'
}
/** Ollama läuft lokal (G21): statt „Keine Kontodaten“ das Wort „lokal“. */
function statusOf(local: boolean, source: (typeof data.value)[number]['source']) {
  if (local) return t.value.local
  return source === 'unavailable' ? t.value.unknown : t.value[source]
}
const providerNames = computed(
  () =>
    new Map([
      ['claude', words.value.claude],
      ['codex', words.value.codex],
      ['gemini', words.value.gemini],
      ['ollama', words.value.ollama],
      ['antigravity', t.value.antigravity]
    ])
)
const providers = computed(() =>
  data.value.map(({ instanceId, windows, source }) => {
    // Mehr als ein Konto: jedes mit seinem Namen (mehrere-konten/09), sonst der Anbieter wie bisher.
    const account = names.value.get(instanceId)
    const name = account ?? providerNames.value.get(providerOfInstance(instanceId)) ?? instanceId
    const local = instanceId === targets.ollama.instanceId
    const status = statusOf(local, source)
    const highest = failed.value ? undefined : [...windows].sort((a, b) => b.used - a.used)[0]
    const summary = highest
      ? [
          highest.group,
          period(highest.minutes),
          t.value.used(percent(highest)),
          t.value.reported(date(highest.reportedAt))
        ]
      : [failed.value ? t.value.failed : status]
    return {
      instanceId,
      name,
      named: account !== undefined || instanceId === 'antigravity',
      windows: windows.map(detail),
      warn: !!highest && highest.used >= 80,
      status,
      indicator: local ? status : indicator(highest, source === 'loading'),
      label: [t.value.title, name, ...summary].filter(Boolean).join(' · ')
    }
  })
)
const details = computed(() => (failed.value ? [] : providers.value))
</script>
<template>
  <div v-if="providers.length || failed" class="indicators" :class="{ accounts: names.size }">
    <button
      v-for="p in providers"
      :key="p.instanceId"
      type="button"
      :popovertarget="id"
      :title="p.label"
      :aria-label="p.label"
      :class="{ warn: p.warn }"
      @click="refresh()"
    >
      <NativeProviderMark :provider="p.instanceId" /><span v-if="p.named" class="name">{{ p.name }}</span
      >{{ p.indicator }}
    </button>
    <button v-if="!providers.length" type="button" :popovertarget="id" @click="refresh()">{{ t.title }} —</button>
    <section :id="id" popover="auto" :aria-label="t.title">
      <header>
        {{ t.title }}<i /><button type="button" :disabled="pending" @click="refresh('now')">{{ t.refresh }}</button>
      </header>
      <p v-if="failed" role="status">{{ t.failed }}</p>
      <ProviderQuotaDetails v-for="p in details" :key="p.instanceId" :provider="p" />
    </section>
  </div>
</template>
<style scoped>
.indicators,
button,
header {
  display: flex;
  align-items: center;
  gap: 6px;
}
.indicators {
  flex: none;
  border-inline-start: 1px solid var(--line);
  padding-left: 6px;
  font-variant-numeric: tabular-nums;
}
/* Mehrere Konten: Wird es eng, kürzen sich nach dem Pfad die Namen, nie ein Wert; ganz stehen sie im Tooltip. */
.indicators.accounts {
  flex: 0 1 auto;
  min-width: 0;
}
.accounts > button {
  /* Zeichen, Abstand, Rand und der Wert bleiben immer stehen. */
  min-width: calc(31px + 6ch);
  white-space: nowrap;
}
.accounts .name {
  min-width: 0;
  max-width: 16ch;
  overflow: hidden;
  text-overflow: ellipsis;
}
button {
  color: inherit;
  font: inherit;
  border: 0;
  background: none;
  cursor: pointer;
  padding: 3px 5px;
  border-radius: var(--radius-s);
}
button:hover {
  background: var(--hover);
  color: var(--text);
}
section {
  position: fixed;
  inset: auto 12px 34px auto;
  margin: 0;
  width: min(380px, calc(100vw - 24px));
  max-height: calc(100vh - 54px);
  box-sizing: border-box;
  overflow: auto;
  background: var(--sidebar);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  padding: 12px 16px 16px;
  font-size: var(--text-s);
  box-shadow: var(--shadow-m);
}
header {
  color: var(--amber);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
header i {
  flex: 1;
  background: var(--line);
  height: 1px;
}
header button,
p {
  color: var(--muted);
  font-weight: 400;
}
button.warn {
  color: var(--amber);
}
</style>

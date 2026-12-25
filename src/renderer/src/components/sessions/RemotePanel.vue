<script setup lang="ts">
import RemoteDiagnostics from './RemoteDiagnostics.vue'
import RemoteDevices from './RemoteDevices.vue'

import { computed } from 'vue'
import { encode } from 'uqr'
import { remoteText } from '../../../../shared/i18n/remote'
import { currentLanguage } from '../../composables/use-i18n'
import type { RemoteInfo, RemoteSettings } from '../../../../shared/remote'
const props = defineProps<{ share: RemoteInfo; pending: boolean }>()
const emit = defineEmits<{ change: [enabled: boolean, options: Omit<RemoteSettings, 'enabled'>] }>()
const t = computed(() => remoteText(currentLanguage()))
const qr = computed(() => {
  const info = props.share
  if (!info.code) return undefined
  const { data } = encode(info.url + '/#' + info.code, { ecc: 'M', border: 4 })
  return {
    size: data.length,
    path: data.flatMap((row, y) => row.map((black, x) => (black ? 'M' + x + ' ' + y + 'h1v1h-1z' : ''))).join('')
  }
})
/** In zwei Gruppen, damit es sich leichter abliest. */
const shownCode = computed(() => props.share.code.replace(/^(\d{3})(\d{3})$/, '$1 $2'))
</script>
<template>
  <RemoteDiagnostics v-if="share.details" :details="share.details" />
  <template v-if="qr">
    <p>{{ t.instructions }}</p>
    <svg :viewBox="'0 0 ' + qr.size + ' ' + qr.size" role="img" :aria-label="t.connect" shape-rendering="crispEdges">
      <rect width="100%" height="100%" fill="white" />
      <path :d="qr.path" fill="black" />
    </svg>
    <p class="code"><span>{{ t.code }}</span><code>{{ shownCode }}</code></p>
  </template>
  <p v-else-if="!share.remembered">{{ t.expired }}</p>
  <code>{{ share.url }}</code>
  <RemoteDevices
    v-if="share.details"
    :details="share.details"
    :pending="pending"
    :inviting="!!qr"
    @change="emit('change', true, $event)"
  />
  <details>
    <summary>{{ t.loadingHelp }}</summary>
    <p>{{ t.firewall }}</p>
  </details>
  <button
    v-if="share.remembered"
    type="button"
    class="button quiet"
    :aria-disabled="pending || undefined"
    @click="emit('change', false, { forget: true })"
  >
    {{ t.forget }}
  </button>
</template>
<style scoped>
svg {
  display: block;
  width: min(100%, 240px);
  height: auto;
  margin: 8px auto;
}
code {
  display: block;
  user-select: text;
  overflow-wrap: anywhere;
}

p,
details,
code {
  margin-block: 8px;
}

.code {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 10px;
}

.code code {
  margin: 0;
  font-size: var(--text-page);
  font-variant-numeric: tabular-nums;
}
</style>

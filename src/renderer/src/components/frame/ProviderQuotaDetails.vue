<script setup lang="ts">
import { providerOfInstance } from '../../../../shared/accounts/instance'
import type { QuotaWindow } from '../../../../shared/provider-quota'
import NativeProviderMark from '../sessions/NativeProviderMark.vue'
type Detail = QuotaWindow & { period: string; reset: string; reported: string; consumption: string }
defineProps<{ provider: { instanceId: string; name: string; status: string; windows: Detail[] } }>()
</script>
<template>
  <article :data-provider="providerOfInstance(provider.instanceId)">
    <strong
      ><NativeProviderMark :provider="provider.instanceId" />{{ provider.name
      }}<small v-if="provider.windows.length">{{ provider.status }}</small></strong
    >
    <p v-if="!provider.windows.length">{{ provider.status }}</p>
    <div
      v-for="item in provider.windows"
      :key="[item.group, item.minutes].join('-')"
      class="window"
      :class="{ warn: item.used >= 80 }"
      :title="item.reported"
    >
      <b v-if="item.group">{{ item.group }}</b>
      <div class="row">{{ item.period }}<time>{{ item.reset }}</time><b>{{ item.consumption }}</b></div>
      <div class="track"><div :style="{ width: item.used + '%' }" /></div>
      <small>{{ item.reported }}</small>
    </div>
  </article>
</template>
<style scoped>
strong,
.row {
  display: flex;
  align-items: center;
  gap: 6px;
}
time,
p,
small {
  color: var(--muted);
  font-weight: 400;
}
article {
  margin-top: 12px;
  --fill: var(--blue);
}
article[data-provider='claude'] {
  --fill: var(--file-orange);
}
article + article {
  padding-top: 12px;
  border-top: 1px solid var(--line);
}
strong {
  font-size: var(--text-m);
}
.window {
  margin-top: 10px;
}
.row {
  flex-wrap: wrap;
}
time {
  margin-left: auto;
}
b {
  font-weight: 500;
}
.warn b {
  color: var(--amber);
}
.track {
  margin: 5px 0 2px;
  background: var(--line);
  border-radius: 4px;
  overflow: hidden;
}
.track div {
  height: 5px;
  background: var(--fill);
  border-radius: inherit;
}
.warn .track div {
  background: var(--amber);
}
p {
  margin: 6px 0 0;
}
</style>

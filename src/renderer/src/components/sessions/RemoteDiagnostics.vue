<script setup lang="ts">
import { computed } from 'vue'
import { remoteText } from '../../../../shared/i18n/remote'
import { currentLanguage } from '../../composables/use-i18n'
import type { RemoteDetails } from '../../../../shared/remote'
const t = computed(() => remoteText(currentLanguage()))
const props = defineProps<{ details: RemoteDetails }>()
const state = computed(
  () => ({ blocked: t.value.blocked, unknown: t.value.unknown, 'no-match': t.value.clear })[props.details.firewall]
)
</script>
<template>
  <p role="status">{{ t.checked }}</p>
  <p :role="details.firewall === 'blocked' ? 'alert' : 'status'">
    {{ state }}
  </p>
  <details>
    <summary>{{ t.fingerprint }}</summary>
    <p>{{ details.custom ? t.custom : t.self }}</p>
    <code>{{ details.fingerprint }}</code>
  </details>
</template>
<style scoped>
p,
details {
  margin-block: 8px;
}
code {
  display: block;
  user-select: text;
  overflow-wrap: anywhere;
}
[role='alert'] {
  font-weight: 600;
}
</style>

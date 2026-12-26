<script setup lang="ts">
/** Steht nur da, wenn der Rechner nicht antwortet: Das Gezeigte bleibt stehen und nennt seinen Stand. */
import { computed } from 'vue'
import AppIcon from '../../../components/ui/AppIcon.vue'
import { currentLocale } from '../../../composables/use-i18n'
import { useConnection } from '../../composables/use-connection'
import { useRemoteText } from '../../composables/use-remote-text'

const { online, seenAt } = useConnection()
const t = useRemoteText()
const seen = computed(
  () => seenAt.value && new Intl.DateTimeFormat(currentLocale(), { timeStyle: 'short' }).format(seenAt.value)
)
</script>

<template>
  <p v-if="!online" class="offline" role="alert">
    <AppIcon name="warning" />{{ t.disconnected }}<template v-if="seen"> · {{ t.asOf(seen) }}</template>
  </p>
</template>

<style scoped>
.offline {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 10px 16px;
  color: var(--red);
  font-size: var(--text-m);
  background: var(--red-bg);
  border-bottom: 1px solid var(--red-line);
}
</style>

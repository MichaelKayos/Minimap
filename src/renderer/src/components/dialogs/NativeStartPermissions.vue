<script setup lang="ts">
import { useId } from 'vue'
import type { StartProfile } from '../../composables/use-native-start'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ available: boolean; coding: boolean; locked: boolean }>()
const profile = defineModel<StartProfile>({ required: true })
const t = useMessages()
const hint = useId()
</script>
<template>
  <label v-if="available" class="field">
    <span class="caption">{{ t.nativeOptions.access }}</span>
    <select
      v-model="profile"
      :disabled="locked"
      class="start-profile"
      :aria-describedby="profile === 'coding' ? hint : undefined"
    >
      <option value="read-only">{{ t.nativeOptions.profiles['read-only'] }}</option>
      <option value="approval">{{ t.nativeOptions.fileApproval }}</option>
      <option v-if="coding" value="coding">{{ t.providerSettings.shellSummary }}</option>
    </select>
    <small v-if="profile === 'coding'" :id="hint">{{ t.nativeOptions.shellWarning }}</small>
  </label>
</template>
<style scoped>
.field {
  grid-column: 1 / -1;
  min-width: 0;
}
select {
  width: 100%;
  max-width: 100%;
}
small {
  white-space: normal;
  line-height: 1.5;
}
</style>

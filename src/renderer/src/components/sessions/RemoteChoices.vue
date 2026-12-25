<script setup lang="ts">
/** Die Knöpfe unter dem Dialog der Fernsteuerung: erneut speichern, ein- oder ausschalten, schließen. */
import { computed } from 'vue'
import { remoteText } from '../../../../shared/i18n/remote'
import { currentLanguage } from '../../composables/use-i18n'
import type { RemoteSettings } from '../../../../shared/remote'
defineProps<{ shared: boolean; pending: boolean; unsaved: boolean }>()
const emit = defineEmits<{ change: [enabled: boolean, options?: Omit<RemoteSettings, 'enabled'>]; close: [] }>()
const t = computed(() => remoteText(currentLanguage()))
</script>
<template>
  <div class="choices">
    <button
      v-if="unsaved"
      class="button"
      type="button"
      :aria-disabled="pending || undefined"
      @click="emit('change', shared, { save: true })"
    >
      {{ t.retry }}
    </button>
    <button class="button" type="button" :aria-disabled="pending || undefined" @click="emit('change', !shared)">
      {{ shared ? t.stop : t.start }}
    </button>
    <button class="button quiet" type="button" @click="emit('close')">{{ t.close }}</button>
  </div>
</template>
<style scoped>
.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>

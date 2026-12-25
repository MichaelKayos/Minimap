<script setup lang="ts">
import { computed } from 'vue'
import { MOST_STARTS_PER_DAY } from '../../../../../shared/workflows/autopilots/limits'
import { useMessages } from '../../../composables/use-i18n'
import { rangeWord, readSettingNumber } from '../../../settings/setting-number'
import { texts } from '../../../workflows/autopilots/texts'
import SwitchButton from '../../ui/SwitchButton.vue'

// Was nur ein Autopilot an Pull Requests hat (workflows/86): „Vorhandene aufnehmen“ und „Starts am Tag“.
defineProps<{
  /** Ob sich am Stand eines Pull Requests erkennen lässt, dass er schon passt. */
  readable: boolean
}>()
const starts = defineModel<number | string>('starts', { required: true })
const existing = defineModel<boolean>('existing', { required: true })
const t = useMessages()
const l = computed(texts)
const invalid = computed(() => 'reason' in readSettingNumber(String(starts.value), 1, MOST_STARTS_PER_DAY))
</script>
<template>
  <div class="pulls">
    <SwitchButton v-if="readable" :on="existing" :label="l.takeExisting" @toggle="existing = $event" />
    <label class="field starts"
      ><span class="caption">{{ l.startsPerDay }}</span>
      <input
        v-model="starts"
        type="number"
        inputmode="numeric"
        min="1"
        :max="MOST_STARTS_PER_DAY"
        step="1"
        data-field="starts-per-day"
        :aria-invalid="invalid ? 'true' : undefined"
      />
      <span v-if="invalid" class="error">{{ rangeWord(t.settingsPage, 1, MOST_STARTS_PER_DAY) }}</span></label
    >
  </div>
</template>
<style scoped>
.pulls {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 12px;
}
.starts {
  width: 120px;
  margin-left: auto;
}
</style>

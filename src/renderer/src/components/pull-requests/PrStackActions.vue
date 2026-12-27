<script setup lang="ts">
/** Was sich an einer Zeile des Stapels ändern lässt (workflows/90): Fastlane und Freigeben, je nach Ordner und Anspruch. */
import { computed } from 'vue'
import { pullRequestClaimTexts } from '../../../../shared/i18n/pull-request-claims'
import { currentLanguage } from '../../composables/use-i18n'
import SwitchButton from '../ui/SwitchButton.vue'

defineProps<{
  /** Wessen Schalter: „PR 352“ oder der Name des Features. */
  name: string
  fastlane?: boolean | undefined
  /** Fastlane lässt sich hier schalten; sonst steht nur das Wort da, wenn sie an ist. */
  markable?: boolean | undefined
  /** Die Nummer des Pull Requests, dessen Anspruch sich hier freigeben lässt. */
  releasable?: number | undefined
  busy: boolean
}>()
defineEmits<{ fastlane: [on: boolean]; release: [] }>()
const t = computed(() => pullRequestClaimTexts[currentLanguage()])
</script>
<template>
  <SwitchButton
    v-if="markable"
    :on="!!fastlane"
    :label="t.fastlane"
    :name="name"
    :disabled="busy"
    @toggle="$emit('fastlane', $event)"
  />
  <span v-else-if="fastlane" class="word">{{ t.fastlane }}</span>
  <button
    v-if="releasable !== undefined"
    data-release
    type="button"
    class="button quiet"
    :aria-label="t.releaseNamed(releasable)"
    :disabled="busy"
    @click="$emit('release')"
  >
    {{ t.release }}
  </button>
</template>
<style scoped>
.word {
  color: var(--muted);
  font-size: var(--text-m);
}
</style>

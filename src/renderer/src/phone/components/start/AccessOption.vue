<script setup lang="ts">
/** Die Berechtigungen, mit denen eine neue Session beginnt. */
import { ShieldCheck } from '@lucide/vue'
import { computed } from 'vue'
import type { RemoteProvider } from '../../../../../shared/remote'
import { useMessages } from '../../../composables/use-i18n'
import ComposerChoice from '../composer/ComposerChoice.vue'
import type { StartChoice } from '../../start/start-choice'

const props = defineProps<{ provider: RemoteProvider; choice: StartChoice; compact?: boolean; arrow?: boolean }>()
const emit = defineEmits<{ pick: [profile: StartChoice['profile']] }>()
const messages = useMessages()
const words = computed(() => ({
  'read-only': messages.value.nativeOptions.profiles['read-only'],
  approval: messages.value.nativeOptions.fileApproval,
  'ask-first': messages.value.nativeOptions.askFirst,
  'allow-all': messages.value.nativeDecision.all
}))

function pick(value: string): void {
  const profile = props.provider.profiles.find((item) => item === value)
  if (profile) emit('pick', profile)
}
</script>

<template>
  <ComposerChoice
    :label="messages.nativeOptions.access"
    :value="choice.profile"
    :shown="words[choice.profile]"
    :compact="compact"
    :arrow="arrow"
    @pick="pick"
  >
    <template #icon><ShieldCheck aria-hidden="true" /></template>
    <option v-for="profile in provider.profiles" :key="profile" :value="profile">{{ words[profile] }}</option>
  </ComposerChoice>
</template>

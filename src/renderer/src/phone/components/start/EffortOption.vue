<script setup lang="ts">
/** Der Aufwand des gewählten Modells, falls es einen kennt. Bei Ollama heißt er „Denken“, wie in der App. */
import { computed } from 'vue'
import type { RemoteProvider } from '../../../../../shared/remote'
import { targets } from '../../../../../shared/provider-settings'
import { useMessages } from '../../../composables/use-i18n'
import ComposerChoice from '../composer/ComposerChoice.vue'
import type { StartChoice } from '../../start/start-choice'

const props = defineProps<{ provider: RemoteProvider; choice: StartChoice; arrow?: boolean }>()
defineEmits<{ pick: [effort: string | null] }>()
const messages = useMessages()
const words = computed(() => messages.value.nativeOptions)
const thinks = computed(() => props.provider.id === targets.ollama.instanceId)
const efforts = computed(() => {
  const { efforts = [], defaultEffort } = props.provider.models.find(({ id }) => id === props.choice.model) ?? {}
  if (!efforts.length) return []
  return [...(defaultEffort ? [] : ['']), ...efforts].map((id) => ({ id, label: label(id) }))
})
function label(id: string): string {
  if (thinks.value) return id ? words.value.thinking.on : words.value.thinking.off
  if (!id) return words.value.providerDefault
  return Object.entries(words.value.efforts).find(([key]) => key === id)?.[1] ?? id
}
</script>

<template>
  <ComposerChoice
    v-if="efforts.length"
    :label="thinks ? words.thinking.title : words.effort"
    :value="choice.effort ?? ''"
    :shown="thinks ? words.thinking.chip(label(choice.effort ?? '')) : label(choice.effort ?? '')"
    :arrow="arrow"
    @pick="$emit('pick', $event || null)"
  >
    <option v-for="item in efforts" :key="item.id" :value="item.id">{{ item.label }}</option>
  </ComposerChoice>
</template>

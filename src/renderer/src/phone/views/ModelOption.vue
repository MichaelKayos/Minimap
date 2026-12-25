<script setup lang="ts">
/** Das Modell, gruppiert nach Anbieter; ein Anbieter, der nicht bereit ist, steht mit seinem Zustand dabei. */
import { computed } from 'vue'
import type { RemoteProvider } from '../../../../shared/remote'
import { useMessages } from '../../composables/use-i18n'
import { providerShortName } from '../../sessions/session-identity'
import { useRemoteText } from '../composables/use-remote-text'
import { selectValue } from '../select-value'
import type { StartChoice } from '../start-choice'

const props = defineProps<{ providers: RemoteProvider[]; choice: StartChoice | undefined }>()
const emit = defineEmits<{ pick: [part: Pick<StartChoice, 'provider' | 'model'>] }>()
const t = useRemoteText()
const messages = useMessages()
/** Je Anbieter seine Modelle, sonst sein Zustand als Wort. */
const groups = computed(() =>
  props.providers.map(({ id, state, models }) => {
    const name = providerShortName(id, messages.value.providerSettings)
    return {
      name,
      missing: state === 'ready' ? undefined : `${name} ${t.value.providerState[state]}`,
      models: models.map((model) => ({ key: `${id} ${model.id}`, provider: id, model: model.id }))
    }
  })
)
const chosenModel = computed(() => (props.choice ? `${props.choice.provider} ${props.choice.model}` : ''))

function pickModel(event: Event): void {
  const found = groups.value.flatMap(({ models }) => models).find(({ key }) => key === selectValue(event))
  if (found) emit('pick', { provider: found.provider, model: found.model })
}
</script>

<template>
  <select v-if="groups.length" :aria-label="messages.nativeOptions.model" :value="chosenModel" @change="pickModel">
    <option v-if="!choice" value="" disabled>{{ t.provider }}</option>
    <optgroup v-for="group in groups" :key="group.name" :label="group.name">
      <option v-if="group.missing" disabled>{{ group.missing }}</option>
      <template v-else>
        <option v-for="item in group.models" :key="item.key" :value="item.key">{{ item.model }}</option>
      </template>
    </optgroup>
  </select>
</template>

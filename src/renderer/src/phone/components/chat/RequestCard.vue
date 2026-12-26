<script setup lang="ts">
/** Worauf der Agent wartet. Die Knöpfe und das Feld für eine eigene Antwort stehen am unteren Rand (`DecisionDock`). */
import { computed } from 'vue'
import type { RemoteRequest } from '../../../../../shared/remote'
import { questionParts } from '../../../../../shared/sessions/native-question'
import DiffTable from '../../../components/ui/DiffTable.vue'
import { useMessages } from '../../../composables/use-i18n'
import { changeSides, changeView } from '../../chat/change-view'
import { useRemoteText } from '../../composables/use-remote-text'
import AskCard from './AskCard.vue'
import ChoiceRows from './ChoiceRows.vue'

const props = defineProps<{
  request: Pick<RemoteRequest, 'kind' | 'subject' | 'choices' | 'change'>
  /** Statt „Frage“, etwa wie viele noch folgen. */
  heading?: string | undefined
}>()
/** Die gewählte Antwort auf eine Frage. */
const answer = defineModel<string>({ required: true })
const t = useRemoteText()
const messages = useMessages()
const question = computed(() => (props.request.kind === 'question' ? questionParts(props.request) : undefined))
const title = computed(() => (question.value && props.heading) ?? t.value[props.request.kind])
const subject = computed(() =>
  question.value ? { text: question.value.question, look: 'asked' } : { text: props.request.subject, look: 'code' }
)
const change = computed(() => {
  const proposed = props.request.change
  return (
    proposed && {
      title: messages.value.nativeOptions.change[proposed.operation],
      folder: props.request.subject.replace(/[^\\/]*$/, ''),
      name: props.request.subject.replace(/^.*[\\/]/, ''),
      view: changeView(proposed),
      sides: changeSides(proposed)
    }
  )
})
</script>

<template>
  <AskCard class="request" :label="t[request.kind]">
    <template #title>{{ title }}<span v-if="change" class="how"> · {{ change.title }}</span></template>
    <p v-if="change" class="subject code"><span class="how">{{ change.folder }}</span><b>{{ change.name }}</b></p>
    <p v-else class="subject" :class="subject.look">{{ subject.text }}</p>
    <div v-if="change" class="patch"><DiffTable :view="change.view" :sides="change.sides" wrap /></div>
    <ChoiceRows
      v-if="question?.choices.length"
      v-model="answer"
      :label="question.question"
      :choices="question.choices"
    />
  </AskCard>
</template>

<style scoped>
.how {
  color: var(--muted);
  font-weight: 400;
}

.subject {
  margin: 4px 0 0;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.asked {
  font-size: var(--text-l);
  font-weight: 650;
}

.code {
  font: var(--text-m) / 1.5 var(--mono);
}

.patch {
  margin-top: 6px;
  padding: 6px 0;
  overflow-x: auto;
  font: var(--text-s) / 1.6 var(--mono);
  background: var(--inset);
  border-radius: var(--radius-m);
}
</style>

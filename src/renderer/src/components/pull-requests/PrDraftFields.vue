<script setup lang="ts">
import { computed, useId } from 'vue'
import { usePrDraft } from '../../composables/use-pr-draft'
import { useMessages } from '../../composables/use-i18n'
import PrCheckoutChoice from './PrCheckoutChoice.vue'
const props = defineProps<{
  contextId: string
  draftKey: string
  title: string
  branch: string
  defaultBase: string
  branches: string[]
}>()
const baseId = useId()
const draft = usePrDraft(() => props.draftKey)
const messages = useMessages()
const words = computed(() => messages.value.workContexts.prDraft)
</script>
<template>
  <div class="line">
    <label
      >{{ words.branch
      }}<input
        v-model="draft.branch"
        @input="draft.reuse = undefined"
        :placeholder="branch"
        :disabled="!!draft.created"
        maxlength="200"
    /></label>
    <label
      >{{ words.base
      }}<input v-model="draft.base" :placeholder="defaultBase" :list="baseId" :disabled="!!draft.created"
    /></label>
    <datalist :id="baseId"><option v-for="name in branches" :key="name" :value="name" /></datalist>
  </div>
  <PrCheckoutChoice
    v-if="contextId && !draft.created"
    :context-id="contextId"
    :draft-key="draftKey"
    :branches="branches"
  />
  <details>
    <summary>{{ title || words.details }}</summary>
    <label
      >{{ words.title }}<input v-model="draft.title" :disabled="!!draft.context" :placeholder="title" maxlength="200"
    /></label>
    <label>{{ words.description }}<textarea v-model="draft.description" :disabled="!!draft.created" rows="2" /></label>
    <label>{{ words.tickets }}<input v-model="draft.tickets" :disabled="!!draft.created" /></label>
  </details>
</template>
<style scoped>
.line,
label {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: var(--muted);
}
label {
  flex: 1 1 155px;
}
input {
  flex: 1;
  min-width: 90px;
  max-width: 100%;
}
textarea {
  width: 100%;
  resize: vertical;
}
details[open] {
  display: grid;
  min-width: 0;
  gap: 8px;
}
summary {
  cursor: pointer;
  color: var(--muted);
}
</style>

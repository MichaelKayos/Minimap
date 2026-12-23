<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
import PrFinding from './PrFinding.vue'
import PrApproval from './PrApproval.vue'
import PrNotes from './PrNotes.vue'
import PrReviewPlan from './PrReviewPlan.vue'
import type { PullRequest } from '../../../../shared/pull-requests'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { active, nameOf } from '../../pull-requests/list'
import { usePromptTextsStore } from '../../stores/prompt-texts'
import { currentLanguage } from '../../composables/use-i18n'
import type { PromptTextId } from '../../../../shared/prompts/texts/ids'

const props = defineProps<{ pr: PullRequest }>()
const emit = defineEmits<{ prepare: [text: string] }>()
const promptTexts = usePromptTextsStore()
// Das Lesen beginnt mit der Ansicht, damit „Vorbereiten“ die Abweichungen schon hat.
void promptTexts.textsReady(currentLanguage())
const store = usePullRequestsStore()
const workflow = useWorkflowStateStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const inspection = computed(() => store.inspection)

const head = computed(() => inspection.value?.head ?? props.pr.github?.head ?? '')
const notes = computed(() => props.pr.notes)
const unresolved = computed(() => notes.value.filter((n) => !n.resolved).length)
const selected = ref<number[]>([])
const mode = ref<'product' | 'design' | 'code'>('product')
// Die Aufträge stehen im Katalog der Prompttexte, mit den Abweichungen des Nutzers (cli-aufrufe/22).
const template = ref<PromptTextId>('review.pull-request')
const index = ref(0)
const criteria = computed(() =>
  workflow.tickets
    .filter((ticket) => props.pr.tickets.includes(ticket.path))
    .flatMap((ticket) =>
      ticket.criteria.map((c) => ({ path: ticket.path, label: c.label, expectation: c.plan?.expectation }))
    )
)
const current = computed(() => criteria.value[index.value])
const key = computed(() =>
  JSON.stringify([props.pr.id, head.value, store.tab, current.value?.path, current.value?.label, mode.value])
)
watch(
  () => props.pr.notes,
  () => {
    selected.value = []
  }
)
async function prepare() {
  // Scheitert das Lesen, gilt die Vorgabe: Die Zeile des Auftrags fehlt nie.
  const texts = await promptTexts.textsReady(currentLanguage())
  const request = [
    texts(template.value),
    nameOf(props.pr),
    props.pr.branch + ' → ' + props.pr.base,
    head.value,
    inspection.value?.base,
    ...selected.value
      .map((i) => notes.value[i])
      .filter(Boolean)
      .map((n) => n?.head + ' · ' + n?.text)
  ]
  emit('prepare', request.filter(Boolean).join('\n'))
}
</script>
<template>
  <PrReviewPlan
    v-if="store.tab === 'review'"
    v-model:mode="mode"
    v-model:index="index"
    :head="head"
    :unresolved="unresolved"
    :count="criteria.length"
    :current="current"
  />
  <template v-if="store.tab === 'discussion'">
    <h2>{{ m.remote }}</h2>
    <p v-for="(text, i) in inspection?.comments" :key="i" class="body">{{ text }}</p>
    <p v-if="!inspection?.comments.length">{{ m.noNotes }}</p>
  </template>
  <h2>{{ store.tab === 'history' ? m.history : m.notes }}</h2>
  <PrFinding
    v-if="store.tab !== 'history' && active(pr)"
    :key="key"
    :pr="pr"
    :draft-key="key"
    :mode="mode"
    :head="head"
    :criterion="current"
  />
  <PrNotes v-model="selected" :pr="pr" :head="head" />
  <template v-if="active(pr) && store.tab !== 'history'">
    <div class="pr-row">
      <select v-model="template" :aria-label="m.template">
        <option value="review.pull-request">{{ m.agent }}</option>
        <option value="review.pull-request-fix">{{ m.correction }}</option>
        <option value="review.pull-request-describe">{{ m.summary }}</option>
      </select>
      <button class="button" @click="prepare">{{ m.prepare }}</button>
    </div>
    <PrApproval v-if="store.tab === 'review' && inspection" :pr="pr" :inspection="inspection" />
  </template>
</template>
<style scoped>
.body {
  white-space: pre-wrap;
}
</style>

<script setup lang="ts">
import { computed, ref } from 'vue'
import CriterionPlanEditor from './CriterionPlanEditor.vue'
import type { CheckPlan } from '../../../../shared/workflow/check-plan'
import type { Criterion, Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'

const props = defineProps<{
  path: Ticket['path']
  criterion: Criterion
  index: number
  readOnly: boolean
  busy: boolean
}>()
const writes = useWorkflowWritesStore()
const t = useMessages()
const words = computed(() => t.value.workflow.ticket.plan)
const plan = computed(() => props.criterion.plan)
const workflow = computed(() => (plan.value?.reference.kind === 'workflow' ? plan.value.reference : undefined))
const editing = ref(false)

const visible = computed(() => plan.value || !props.readOnly)
const canEdit = computed(() => editing.value && !props.readOnly)
const editLabel = computed(() => (plan.value ? words.value.edit : words.value.add))
async function save(value: CheckPlan | null | undefined): Promise<void> {
  if (value === undefined || props.busy || props.readOnly) return
  const done = await writes.update(props.path, {
    kind: 'criterionPlan',
    index: props.index,
    label: props.criterion.label,
    plan: value
  })
  if (done) editing.value = false
}
</script>

<template>
  <div v-if="visible" class="check-plan">
    <CriterionPlanEditor v-if="canEdit" :plan="plan" :busy="busy" @save="save" @cancel="editing = false" />
    <template v-else>
      <div v-if="plan">
        <strong>{{ words.planned }}</strong> · {{ words.depths[plan.kind] }} · {{ words.sources[plan.reference.kind] }}
        <span v-if="workflow">{{ workflow.id }}@{{ workflow.version }}</span>
        <div>{{ plan.expectation }}</div>
      </div>
      <button v-if="!readOnly" type="button" class="edit-plan" :disabled="busy" @click="editing = true">
        {{ editLabel }}
      </button>
    </template>
  </div>
</template>

<style scoped>
.check-plan {
  flex-basis: 100%;
  min-width: 0;
  margin: -4px 0 6px 22px;
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}
.edit-plan {
  color: var(--muted);
  padding: 2px 0;
}
.edit-plan:hover {
  color: var(--text);
}
</style>

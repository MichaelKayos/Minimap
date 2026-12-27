<script setup lang="ts">
import { computed, ref } from 'vue'
import * as v from 'valibot'
import { checkPlan, type CheckPlan } from '../../../../shared/workflow/check-plan'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ plan: CheckPlan | undefined; busy: boolean }>()
defineEmits<{ save: [value: CheckPlan | null | undefined]; cancel: [] }>()
const t = useMessages()
const words = computed(() => t.value.workflow.ticket.plan)

const reference = props.plan?.reference
const depth = ref<CheckPlan['kind']>(props.plan?.kind ?? 'standard')
const source = ref<CheckPlan['reference']['kind']>(reference?.kind ?? 'manual')
const expectation = ref(props.plan?.expectation ?? '')
const workflow = ref(reference?.kind === 'workflow' ? reference.id : '')
const version = ref(reference?.kind === 'workflow' ? reference.version : '')
const draft = computed(() => {
  const reference =
    source.value === 'workflow'
      ? { kind: source.value, id: workflow.value, version: version.value }
      : { kind: source.value }
  const result = v.safeParse(checkPlan, { kind: depth.value, expectation: expectation.value, reference })
  return result.success ? result.output : undefined
})

const separator = computed(() => expectation.value.includes('·'))
const invalidTarget = computed(() => source.value === 'workflow' && expectation.value.trim() && !draft.value)
const disabled = computed(() => props.busy || !draft.value)
</script>
<template>
  <form class="plan-editor" @submit.prevent="$emit('save', draft)" @keydown.esc.stop="$emit('cancel')">
    <label
      >{{ words.depth }}
      <select v-model="depth" name="depth">
        <option v-for="(label, id) in words.depths" :key="id" :value="id">{{ label }}</option>
      </select>
    </label>
    <label>{{ words.expectation }}<input v-model="expectation" name="expectation" maxlength="500" required /></label>
    <label
      >{{ words.source }}
      <select v-model="source" name="source">
        <option v-for="(label, id) in words.sources" :key="id" :value="id">{{ label }}</option>
      </select>
    </label>
    <template v-if="source === 'workflow'">
      <label>{{ words.id }}<input v-model="workflow" name="workflow" maxlength="128" required /></label>
      <label>{{ words.version }}<input v-model="version" name="version" maxlength="128" required /></label>
    </template>
    <small v-if="separator">{{ words.separator }}</small>
    <small v-else-if="invalidTarget">{{ words.identifier }}</small>
    <div class="actions">
      <button class="button" type="submit" :disabled="disabled">{{ words.save }}</button>
      <button class="button" type="button" @click="$emit('cancel')">{{ words.cancel }}</button>
      <button v-if="plan" class="button" type="button" :disabled="busy" @click="$emit('save', null)">
        {{ words.remove }}
      </button>
    </div>
  </form>
</template>
<style scoped>
.plan-editor,
.plan-editor label {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
}
.plan-editor input,
.plan-editor select {
  min-width: 0;
  width: 100%;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
</style>

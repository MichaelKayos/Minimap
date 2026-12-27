<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { ListChecks, ChevronRight, Plus, Trash2 } from '@lucide/vue'
import { maxPlanSteps, planRunning, validSteps, type NativePlan } from '../../../../shared/sessions/native-plan'
import { permittedNativeProfiles, type NativeCapabilities } from '../../../../shared/sessions/native-provider'
import { canImplement, editSteps, setPlanStep } from '../../sessions/native-plan'
import type { Draft } from '../../sessions/native-queue'
import { useMessages } from '../../composables/use-i18n'
import NativePlanStep from './NativePlanStep.vue'
const props = defineProps<{
  draft: Draft
  plan: NativePlan
  capabilities: NativeCapabilities | undefined
  locked: boolean
}>()
const emit = defineEmits<{ implement: []; dismiss: [] }>()
const words = useMessages()
const t = computed(() => words.value.nativePlan)
const confirm = ref(false)
const panel = useTemplateRef('panel')
const list = useTemplateRef('list')
const disabled = computed(() => props.locked || planRunning(props.plan))
const writable = computed(() => props.capabilities && permittedNativeProfiles(props.capabilities).includes('approval'))
const canStart = computed(() => !disabled.value && canImplement(props.plan, props.draft.options, props.capabilities))
const count = computed(() => props.plan.steps.filter((step) => step.done).length)
const complete = computed(() => !!props.plan.steps.length && count.value === props.plan.steps.length)
const status = computed(() => t.value.phase[props.plan.phase])
const access = computed(() =>
  props.draft.options?.shell ? words.value.nativeOptions.askFirst : words.value.nativeOptions.fileApproval
)
const hint = computed(() => {
  if (disabled.value || !props.plan.steps.length) return ''
  if (complete.value) return t.value.done
  if (!validSteps(props.plan)) return t.value.invalid
  if (!writable.value) return t.value.unavailable
  return canStart.value ? access.value : t.value.choose
})
watch(
  () => props.plan.phase,
  (phase) => {
    confirm.value = false
    if (panel.value) panel.value.open = !planRunning(props.plan) && phase !== 'reported'
  }
)
function add() {
  if (disabled.value || props.plan.steps.length >= maxPlanSteps) return
  setPlanStep(props.plan, props.plan.steps.length, { text: '', done: false })
  void nextTick(() => list.value?.lastElementChild?.querySelector('textarea')?.focus())
}
function discard() {
  if (!disabled.value) emit('dismiss')
}
</script>
<template>
  <details ref="panel" class="native-plan" :open="!planRunning(plan) && !complete">
    <summary>
      <ChevronRight class="chevron" :size="13" aria-hidden="true" />
      <ListChecks :size="15" aria-hidden="true" />
      <strong>{{ t.title }}</strong>
      <span class="truncate" role="status" :title="status">{{ status }}</span>
      <span v-if="plan.steps.length" class="count">{{ t.completed(count, plan.steps.length) }}</span>
    </summary>
    <div class="body">
      <p class="goal" :title="plan.goal">{{ plan.goal }}</p>
      <ol ref="list">
        <NativePlanStep
          v-for="(step, index) in plan.steps"
          :key="index"
          :step="step"
          :index="index"
          :last="index === plan.steps.length - 1"
          :locked="disabled"
          @move="editSteps(plan.steps, index, $event)"
          @change="setPlanStep(plan, index, $event)"
        />
      </ol>
      <div v-if="!disabled" class="controls">
        <button
          type="button"
          class="button quiet add-step small"
          :disabled="plan.steps.length >= maxPlanSteps"
          @click="add"
        >
          <Plus :size="13" aria-hidden="true" />{{ t.add }}
        </button>
        <button
          type="button"
          class="button quiet discard small"
          :title="t.dismiss"
          :aria-label="t.dismiss"
          @click="confirm = true"
        >
          <Trash2 :size="13" aria-hidden="true" />
        </button>
      </div>
      <div v-if="confirm" class="controls">
        <span>{{ t.discard }}</span>
        <button type="button" class="button quiet small" @click="confirm = false">{{ t.cancel }}</button>
        <button type="button" class="button danger small" @click="discard">{{ t.dismiss }}</button>
      </div>
      <div v-else-if="hint" class="controls">
        <span>{{ hint }}</span>
        <button v-if="canStart" type="button" class="button primary implement small" @click="emit('implement')">
          {{ t.implement }}
        </button>
      </div>
    </div>
  </details>
</template>
<style scoped>
.native-plan {
  border: 1px solid var(--composer-edge);
  border-radius: var(--radius-m);
  margin-bottom: 6px;
  font-size: var(--text-s);
  color: var(--composer-label);
  background: var(--composer-background);
}
summary {
  display: flex;
  align-items: center;
  gap: 6px;
  list-style: none;
  padding: 7px 9px;
  cursor: pointer;
  outline-offset: -1px;
}
summary::-webkit-details-marker {
  display: none;
}
summary svg,
.count {
  flex: none;
}
.native-plan[open] .chevron {
  transform: rotate(90deg);
}
strong,
.goal {
  color: var(--text);
}
.count,
.discard,
.implement {
  margin-left: auto;
}
.body {
  padding: 0 10px 8px;
  max-height: 30vh;
  overflow: auto;
}
.goal {
  margin: 0 0 4px;
  overflow: auto;
  max-height: 3lh;
  font-size: var(--text-m);
}
ol {
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--text-m);
}
.controls {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  margin-top: 5px;
}
.button {
  gap: 4px;
}
</style>

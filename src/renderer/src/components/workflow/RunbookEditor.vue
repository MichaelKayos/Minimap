<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { stepTypes, stepStates, type RunbookStep } from '../../../../shared/workflow/runbook'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ step: RunbookStep; busy: boolean }>()
const emit = defineEmits<{ save: [step: RunbookStep]; cancel: []; edit: [step: RunbookStep] }>()
const t = useMessages()
const words = computed(() => t.value.workflow.runbook)
const draft = ref({ ...props.step })
watch(draft, (item) => emit('edit', { ...item }), { deep: true })
const valid = computed(() => draft.value.name.trim() && (draft.value.type !== 'command' || draft.value.command.trim()))
</script>
<template>
  <form @submit.prevent="emit('save', { ...draft })" @keydown.esc.stop.prevent="emit('cancel')">
    <fieldset :disabled="busy">
      <label>{{ words.name }}<input v-model="draft.name" class="step-name" maxlength="500" required /></label>
      <label
        >{{ words.type
        }}<select v-model="draft.type">
          <option v-for="type in stepTypes" :key="type" :value="type">{{ words.types[type] }}</option>
        </select></label
      >
      <label>{{ words.reference }}<input v-model="draft.reference" maxlength="500" /></label>
      <label>{{ words.environment }}<input v-model="draft.environment" maxlength="500" /></label>
      <label v-if="draft.type === 'command' || draft.command" class="wide"
        >{{ words.command }}<textarea v-model="draft.command" maxlength="30000" />
      </label>
      <label class="wide">{{ words.details }}<textarea v-model="draft.details" maxlength="30000" rows="3" /></label>
      <label
        >{{ words.status
        }}<select v-model="draft.status">
          <option v-for="state in stepStates" :key="state" :value="state">{{ words.states[state] }}</option>
        </select></label
      >
      <div>
        <button type="button" class="button quiet" @click="emit('cancel')">{{ words.cancel }}</button
        ><button type="submit" class="button primary" :disabled="!valid">{{ words.save }}</button>
      </div>
    </fieldset>
  </form>
</template>
<style scoped>
fieldset {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
  gap: 10px;
  padding: 12px;
  min-width: 0;
  margin: 0 0 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}
label {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.wide {
  grid-column: 1/-1;
}
div {
  display: flex;
  align-items: end;
  justify-content: end;
  gap: 6px;
  flex-wrap: wrap;
}
</style>

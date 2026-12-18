<script setup lang="ts">
import { computed } from 'vue'
import { intervals, type Automation, type AutomationConfig } from '../../../../shared/sessions/native-automation'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { useMessages } from '../../composables/use-i18n'
import { providerName } from '../../sessions/session-identity'
import { useAutomationForm } from '../../composables/use-automation-form'
const props = defineProps<{ snapshot: NativeSnapshot; job?: Automation | undefined; disabled: boolean }>()
const emit = defineEmits<{ cancel: []; save: [config: AutomationConfig] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeAutomation)
const { config, loading, provider, targets, models, model, git, base, accepted, instruction, kind, minutes } =
  useAutomationForm(props.snapshot, props.job)
const hint = computed(
  () => ({ agent: t.value.readOnly, ci: t.value.introCi, tickets: t.value.ticketScope })[kind.value]
)
const blocked = computed(() => !config.value && !loading.value && (kind.value === 'ci' || !!provider.value))
const ready = computed(() => !props.disabled && !loading.value && !!config.value?.instruction && accepted.value)
function submit() {
  if (ready.value && config.value) emit('save', config.value)
}
</script>
<template>
  <form @submit.prevent="submit">
    <label
      >{{ t.scope
      }}<select v-model="kind">
        <option v-for="(label, id) in t.kinds" :key="id" :value="id">{{ label }}</option>
      </select></label
    >
    <p>{{ hint }}</p>
    <div v-if="kind === 'agent'" class="choices">
      <label
        >{{ t.provider
        }}<select v-model="provider">
          <option value="" disabled>{{ t.select }}</option>
          <option v-for="id in targets" :key="id" :value="id">{{ providerName(id, messages.providerSettings) }}</option>
        </select></label
      >
      <label
        >{{ t.model
        }}<select v-model="model">
          <option v-for="id in models" :key="id" :value="id">{{ id }}</option>
        </select></label
      >
    </div>
    <template v-if="git">
      <p>{{ t.repo }} · {{ git.repository }} · {{ git.branch }}</p>
      <label
        >{{ t.target
        }}<select v-model="base">
          <option v-for="id in git.bases" :key="id">{{ id }}</option>
        </select></label
      >
    </template>
    <p v-if="loading" role="status">{{ t.checking }}</p>
    <p v-if="blocked" role="alert">{{ t.blocked }}</p>
    <p v-if="kind !== 'agent'">{{ t.local }}</p>
    <label>{{ t.goal }}<textarea v-model="instruction" rows="3" maxlength="2000" required /></label>
    <label
      >{{ t.interval
      }}<select v-model="minutes">
        <option v-for="interval in intervals" :key="interval" :value="interval">{{ t.intervals[interval] }}</option>
      </select></label
    >
    <label class="confirm"><input type="checkbox" v-model="accepted" />{{ t.confirm }}</label>
    <div class="commands">
      <button type="button" class="button quiet" @click="$emit('cancel')">{{ t.cancel }}</button
      ><button type="submit" class="button primary" :disabled="!ready">{{ t.save }}</button>
    </div>
  </form>
</template>
<style scoped>
form,
label {
  display: grid;
  min-width: 0;
  gap: 6px;
}
form {
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
}
.choices {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(155px, 1fr));
  gap: 10px;
}
.confirm {
  display: flex;
  align-items: center;
}
select,
textarea {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  font: inherit;
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  padding: 6px 8px;
  background: var(--inset);
}
textarea {
  resize: vertical;
}
.commands {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}
</style>

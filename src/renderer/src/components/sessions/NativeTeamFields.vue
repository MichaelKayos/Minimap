<script setup lang="ts">
import { computed } from 'vue'
import type { NativeCapabilities } from '../../../../shared/sessions/native-provider'
import { useMessages } from '../../composables/use-i18n'
import { providerName } from '../../sessions/session-identity'
defineProps<{
  providers: string[]
  places: { key: string; path: string; busy: boolean }[]
  data: NativeCapabilities | undefined
  review: boolean
  approved: boolean
  commands: boolean
}>()
const messages = useMessages()
const t = computed(() => messages.value.nativeTeam)
const labels = computed(() => messages.value.nativeOptions)
const agent = defineModel<string>('agent', { required: true })
const model = defineModel<string>('model', { required: true })
const folder = defineModel<string>('folder', { required: true })
const goal = defineModel<string>('goal', { required: true })
const access = defineModel<'read-only' | 'approval' | 'shell'>('access', { required: true })
</script>
<template>
  <div class="fields">
    <label
      >{{ t.agent
      }}<select v-model="agent">
        <option v-for="name in providers" :key="name" :value="name">
          {{ providerName(name, messages.providerSettings) }}
        </option>
      </select></label
    >
    <label
      >{{ labels.model
      }}<select v-model="model">
        <option v-for="item in data?.models" :key="item.id" :value="item.id">{{ item.id }}</option>
      </select></label
    >
    <label class="path"
      >{{ labels.cwd
      }}<select v-model="folder">
        <option v-for="place in places" :key="place.key" :value="place.key">
          {{ place.path }}{{ place.busy ? ' · ' + t.inUse : '' }}
        </option>
      </select></label
    >
    <label
      >{{ labels.access
      }}<select v-model="access" :disabled="!!review">
        <option value="read-only">{{ labels.profiles['read-only'] }}</option>
        <option v-if="approved" value="approval">{{ labels.fileApproval }}</option>
        <option v-if="commands" value="shell">{{ labels.askFirst }}</option>
      </select></label
    >
  </div>
  <label>{{ t.prompt }}<textarea v-model="goal" rows="3" maxlength="4096" /></label>
</template>
<style scoped>
.fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr));
  gap: 0 10px;
}
.path {
  grid-column: 1/-1;
  color: var(--muted);
}
label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  font-size: var(--text-s);
  margin-bottom: 10px;
  color: var(--muted);
}
select,
textarea {
  min-width: 0;
  max-width: 100%;
  font-size: var(--text-m);
}
textarea {
  resize: vertical;
}
</style>

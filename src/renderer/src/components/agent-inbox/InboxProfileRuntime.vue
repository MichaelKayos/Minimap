<script setup lang="ts">
import { computed } from 'vue'
import { inboxProfileModels, type InboxProfileFields } from '../../../../shared/agent-inbox/profile-edit'
import type { SessionTemplate } from '../../../../shared/workflow/templates'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'
defineProps<{ templates: SessionTemplate[] }>()
const fields = defineModel<InboxProfileFields>({ required: true })
import { offeredEfforts } from '../../../../shared/agent-inbox/profile-fields'
import { useOfferedModels } from '../../composables/use-offered-models'
const offered = useOfferedModels(() => fields.value.provider)
const t = useInboxProfileMessages()
/** Ein gespeichertes Modell bleibt wählbar, auch wenn die CLI es gerade nicht nennt. */
const models = computed(() => {
  const { model, provider } = fields.value
  const words = t.value.inboxProfile.models
  if (provider !== 'gemini' && provider !== 'codex') return inboxProfileModels.map((id) => ({ id, label: words[id] }))
  const known = model === 'default' || offered.value.includes(model) ? offered.value : [model, ...offered.value]
  return [{ id: 'default', label: words.default }, ...known.map((id) => ({ id, label: id }))]
})
function selectTemplate(event: Event): void {
  if (event.target instanceof HTMLSelectElement) fields.value.template = event.target.value || undefined
}
</script>
<template>
  <details>
    <summary>{{ t.inboxProfile.advanced }}</summary>
    <div class="triple">
      <label v-if="fields.provider !== 'ollama'" class="field">
        <span class="caption">{{ t.inboxProfile.model }}</span>
        <select v-model="fields.model">
          <option v-for="{ id, label } in models" :key="id" :value="id">{{ label }}</option>
        </select>
      </label>
      <label class="field">
        <span class="caption">{{ t.inboxProfile.effort }}</span>
        <select v-model="fields.effort">
          <option v-for="effort in offeredEfforts(fields.provider)" :key="effort" :value="effort">
            {{ t.inboxProfile.efforts[effort] }}
          </option>
        </select>
      </label>
    </div>
    <label class="field">
      <span class="caption">{{ t.inboxProfile.template }} <small>{{ t.inboxProfile.optional }}</small></span>
      <select :value="fields.template ?? ''" @change="selectTemplate">
        <option value="">{{ t.inboxProfile.noTemplate }}</option>
        <option
          v-if="fields.template && !templates.some(({ id: key }) => key === fields.template)"
          :value="fields.template"
        >
          {{ fields.template }}
        </option>
        <option v-for="template in templates" :key="template.id" :value="template.id">{{ template.name }}</option>
      </select>
    </label>
  </details>
</template>
<style scoped>
.triple {
  display: grid;
  gap: 10px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
details {
  padding-block: 10px;
  border-block: 1px solid var(--line);
}
summary {
  cursor: pointer;
  font-weight: 600;
}
.triple,
details > .field {
  margin-top: 10px;
}

@media (max-width: 520px) {
  .triple {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

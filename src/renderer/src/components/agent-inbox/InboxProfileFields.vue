<script setup lang="ts">
import {
  inboxActivations,
  inboxCapabilities,
  inboxProfileEfforts,
  inboxProfileModels,
  type InboxProfileFields
} from '../../../../shared/agent-inbox/profile-edit'
import type { SessionTemplate } from '../../../../shared/workflow/templates'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ id: string; targets: { value: string; label: string }[]; templates: SessionTemplate[] }>()
const fields = defineModel<InboxProfileFields>({ required: true })
const t = useMessages()

function selectTemplate(event: Event): void {
  if (event.target instanceof HTMLSelectElement) fields.value.template = event.target.value || undefined
}
</script>

<template>
  <div class="fields">
    <div class="pair">
      <label class="field">
        <span class="caption">{{ t.inboxProfile.name }}</span>
        <input v-model="fields.name" type="text" maxlength="1000" required autofocus />
      </label>
      <label class="field">
        <span class="caption">{{ t.inboxProfile.id }}</span>
        <input class="id" :value="id" type="text" readonly />
      </label>
    </div>
    <label class="field">
      <span class="caption">{{ t.inboxProfile.description }}</span>
      <input v-model="fields.description" type="text" maxlength="1000" />
    </label>
    <label class="field">
      <span class="caption">{{ t.inboxProfile.prompt }}</span>
      <textarea v-model="fields.body" rows="4" maxlength="65536" />
    </label>
    <div class="triple">
      <label class="field">
        <span class="caption">{{ t.inboxProfile.provider }}</span>
        <select disabled>
          <option>{{ t.inboxProfile.claude }}</option>
        </select>
      </label>
      <label class="field">
        <span class="caption">{{ t.inboxProfile.model }}</span>
        <select v-model="fields.model">
          <option v-for="model in inboxProfileModels" :key="model" :value="model">
            {{ t.inboxProfile.models[model] }}
          </option>
        </select>
      </label>
      <label class="field">
        <span class="caption">{{ t.inboxProfile.effort }}</span>
        <select v-model="fields.effort">
          <option v-for="effort in inboxProfileEfforts" :key="effort" :value="effort">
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
    <hr class="divider" />
    <fieldset>
      <legend class="caption">{{ t.inboxProfile.activation }}</legend>
      <div class="radio-row">
        <label v-for="activation in inboxActivations" :key="activation" class="check-toggle">
          <input v-model="fields.activation" type="radio" name="inbox-activation" :value="activation" />
          {{ t.inbox.involvement[activation] }}
        </label>
      </div>
    </fieldset>
    <fieldset>
      <legend class="caption">{{ t.inboxProfile.capability }}</legend>
      <div class="radio-row">
        <label v-for="capability in inboxCapabilities" :key="capability" class="check-toggle">
          <input v-model="fields.capabilityProfile" type="radio" name="inbox-capability" :value="capability" />
          {{ t.inboxProfile.capabilities[capability] }}
        </label>
      </div>
    </fieldset>
    <fieldset>
      <legend class="caption">{{ t.inboxProfile.targets }}</legend>
      <div class="target-list">
        <label v-for="target in targets" :key="target.value" class="check-toggle">
          <input v-model="fields.allowedTargets" type="checkbox" :value="target.value" />
          {{ target.label }}
        </label>
      </div>
    </fieldset>
  </div>
</template>

<style scoped>
.fields {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.pair,
.triple {
  display: grid;
  gap: 10px;
}

.pair {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.triple {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.id {
  font-family: var(--mono);
}

textarea {
  min-height: 90px;
  resize: vertical;
}

.divider {
  width: 100%;
  margin: 0;
  border: 0;
  border-top: 1px solid var(--line);
}

fieldset {
  display: grid;
  gap: 4px;
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

legend {
  margin-bottom: 4px;
  padding: 0;
}

.radio-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
}

.target-list {
  display: grid;
  gap: 2px;
  max-height: 210px;
  overflow: auto;
  padding: 4px;
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}

.target-list label {
  min-height: 30px;
  padding-inline: 8px;
  border-radius: var(--radius-s);
}

.target-list label:hover {
  background: var(--hover);
}

@media (max-width: 520px) {
  .triple {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

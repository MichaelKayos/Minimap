<script setup lang="ts">
/** Das Formular eines Agenten, von oben: wer er ist, womit er läuft, was er darf. */
import { computed } from 'vue'
import type { AgentTemplate } from '../../../../../shared/agent-editing'
import { inboxActivations, inboxProfileModels } from '../../../../../shared/agent-inbox/profile-edit'
import type { InboxProfileFields } from '../../../../../shared/agent-inbox/profile-edit'
import { namesOwnModels, offeredCapabilities, offeredEfforts } from '../../../../../shared/agent-inbox/profile-fields'
import { profileProviders } from '../../../../../shared/agent-profiles/model'
import { modelAliases } from '../../../../../shared/new-session'
import { shownModel, toggled, withProvider, type AgentDraft } from '../../agents/agent-fields'
import { useRemoteText } from '../../composables/use-remote-text'
import AbilityField from './AbilityField.vue'
import FieldRow from './FieldRow.vue'

const props = defineProps<{
  draft: AgentDraft
  /** Zur Wahl, solange es ihn noch nicht gibt. */
  templates: AgentTemplate[]
  /** An wen er schreiben kann: Adresse und Name. */
  targets: { value: string; label: string }[]
  /** Nur lesen, oder es speichert gerade. */
  locked: boolean
}>()
const emit = defineEmits<{ write: [part: Partial<InboxProfileFields>]; template: [id: string] }>()
const t = useRemoteText()
const fields = computed(() => props.draft.fields)
const provider = computed(() => fields.value.provider ?? 'claude-code')
const mailbox = computed(() => provider.value === 'mailbox')
const named = <Value extends string>(values: readonly Value[], words: Record<Value, string>) =>
  values.map((value) => ({ value, name: words[value] }))
const words = computed(() => t.value.agents)
const templates = computed(() => [
  { value: '', name: words.value.noTemplate },
  ...props.templates.map(({ id, name }) => ({ value: id, name }))
])
const providers = computed(() => named(profileProviders, words.value.providers))
const models = computed(() =>
  inboxProfileModels.map((value) => ({
    value,
    name: value === 'default' ? words.value.standard : modelAliases[value].name
  }))
)
const efforts = computed(() => named(offeredEfforts(provider.value), words.value.efforts))
const rights = computed(() => named(offeredCapabilities(provider.value), words.value.right))
const activations = computed(() => named(inboxActivations, words.value.activations))
</script>

<template>
  <fieldset :disabled="locked">
    <FieldRow
      v-if="props.templates.length"
      :label="words.template"
      :value="draft.template"
      :options="templates"
      @pick="$emit('template', $event)"
    />
    <label class="field"
      ><span>{{ words.name }}</span
      ><input
        type="text"
        :value="fields.name"
        maxlength="120"
        autocomplete="off"
        enterkeyhint="next"
        @input="emit('write', { name: ($event.target as HTMLInputElement).value })"
    /></label>
    <label class="field"
      ><span>{{ words.description }}</span
      ><input
        type="text"
        :value="fields.description"
        maxlength="1000"
        autocomplete="off"
        @input="emit('write', { description: ($event.target as HTMLInputElement).value })"
    /></label>
    <label v-if="!mailbox" class="field"
      ><span>{{ words.prompt }}</span
      ><textarea
        :value="fields.body"
        rows="6"
        @input="emit('write', { body: ($event.target as HTMLTextAreaElement).value })"
      />
    </label>
    <section class="group">
      <h2>{{ words.run }}</h2>
      <FieldRow
        :label="words.provider"
        :value="provider"
        :options="providers"
        @pick="emit('write', withProvider(fields, $event))"
      />
      <template v-if="!mailbox">
        <label v-if="namesOwnModels(provider)" class="inline"
          ><span>{{ words.model }}</span
          ><input
            type="text"
            :value="shownModel(fields)"
            :placeholder="words.standard"
            maxlength="200"
            autocapitalize="off"
            autocomplete="off"
            autocorrect="off"
            spellcheck="false"
            @input="emit('write', { model: ($event.target as HTMLInputElement).value || 'default' })"
        /></label>
        <FieldRow
          v-else
          :label="words.model"
          :value="shownModel(fields)"
          :options="models"
          @pick="emit('write', { model: $event })"
        />
        <FieldRow
          :label="words.effort"
          :value="fields.effort"
          :options="efforts"
          @pick="emit('write', { effort: $event })"
        />
        <FieldRow
          :label="words.rights"
          :value="fields.capabilityProfile"
          :options="rights"
          @pick="emit('write', { capabilityProfile: $event })"
        />
        <FieldRow
          :label="words.activation"
          :value="fields.activation"
          :options="activations"
          @pick="emit('write', { activation: $event })"
        />
      </template>
    </section>
    <section class="group" role="group" aria-labelledby="agent-targets">
      <h2 id="agent-targets">{{ words.targets }}</h2>
      <label v-for="target in targets" :key="target.value" class="check"
        ><span>{{ target.label }}</span
        ><input
          type="checkbox"
          :checked="fields.allowedTargets.includes(target.value)"
          @change="emit('write', { allowedTargets: toggled(fields.allowedTargets, target.value) })"
      /></label>
    </section>
    <AbilityField
      :label="words.abilities"
      :abilities="fields.capabilities ?? []"
      @write="emit('write', { capabilities: $event })"
    />
  </fieldset>
</template>

<style scoped>
fieldset {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.field {
  display: grid;
  gap: 4px;
  margin-top: 14px;
}

.field > span {
  color: var(--muted);
  font-size: var(--text-m);
}

.field > :is(input, textarea) {
  width: 100%;
  box-sizing: border-box;
}

fieldset .field > textarea {
  max-height: 60dvh;
  resize: vertical;
  line-height: 1.5;
  field-sizing: content;
  min-height: 160px;
}

.group > * + :not(h2 + *) {
  border-top: 1px solid var(--line);
}

:is(.inline, .check) {
  display: flex;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
}

.check > span {
  min-width: 0;
  overflow-wrap: anywhere;
}

.check input {
  flex: none;
  width: 22px;
  height: 22px;
  margin: 0;
}

.inline input {
  flex: 1;
  min-width: 0;
  max-width: 62%;
  padding-right: 0;
  text-align: right;
  background: transparent;
  border-color: transparent;
}
</style>

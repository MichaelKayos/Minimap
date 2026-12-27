<script setup lang="ts">
import { computed } from 'vue'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'
import type { Member } from '../../agent-inbox/team'
const props = defineProps<{
  matrix: boolean
  expanded: boolean
  disabled: boolean
  locked: boolean
  saved: boolean
  count: number
  blocked: boolean
  targets: { id: string; name: string }[]
}>()
const row = defineModel<Member>({ required: true })
const t = useInboxProfileMessages()
const words = computed(() => t.value.inboxProfile)
const recipients = computed(() => props.targets.filter((target) => target.id !== 'agent:' + row.value.id))
const label = computed(() => (props.saved ? words.value.created : words.value.existing))
const editable = computed(() => !props.matrix && !row.value.existing)
</script>
<template>
  <section :data-member="row.id">
    <label v-if="!matrix" class="member">
      <input type="checkbox" v-model="row.chosen" :disabled="disabled" />
      <strong>{{ row.fields.name || row.id }}</strong>
      <span v-if="locked">{{ label }}</span>
    </label>
    <details v-if="row.chosen" :open="expanded">
      <summary>
        {{ matrix ? row.fields.name : '@' + row.id }} · {{ count }}
        <span v-if="blocked" class="warning">{{ words.deadEnd }}</span>
      </summary>
      <fieldset :disabled="disabled">
        <template v-if="editable">
          <label class="field">{{ words.name }}<input type="text" v-model="row.fields.name" maxlength="1000" /></label>
          <label class="field"
            >{{ words.prompt }}<textarea v-model="row.fields.body" rows="3" maxlength="65536" />
          </label>
          <label class="field"
            >{{ words.activation }}
            <select v-model="row.fields.activation">
              <option value="manual">{{ t.inbox.involvement.manual }}</option>
              <option value="addressed">{{ t.inbox.involvement.addressed }}</option>
              <option value="disabled">{{ t.inbox.involvement.disabled }}</option>
            </select>
          </label>
          <label class="field"
            >{{ words.capability }}
            <select v-model="row.fields.capabilityProfile">
              <option value="read-only">{{ words.capabilities['read-only'] }}</option>
              <option value="workspace">{{ words.capabilities.workspace }}</option>
            </select>
          </label>
        </template>
        <span class="caption">{{ words.targets }}</span>
        <div class="contacts">
          <label v-for="target in recipients" :key="target.id">
            <input type="checkbox" v-model="row.fields.allowedTargets" :value="target.id" />{{ target.name }}
          </label>
        </div>
      </fieldset>
    </details>
  </section>
</template>
<style scoped>
.member,
.contacts label {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
}
summary {
  cursor: pointer;
  padding: 8px 0;
}
fieldset {
  display: grid;
  gap: 8px;
  min-width: 0;
  padding: 0 12px;
  border: 0;
}
.contacts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 4px;
}
.contacts label:hover {
  background: var(--hover);
}
</style>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { InboxGrant, InboxAccessDecision } from '../../../../shared/agent-inbox/access'
import { currentLocale } from '../../composables/use-i18n'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'

const props = defineProps<{ grant: InboxGrant; busy: boolean }>()
const approved = ref([...props.grant.requested.rights])
function allow(kind: 'once' | 'always') {
  const generation = props.grant.generation
  const changed = approved.value.length !== props.grant.requested.rights.length
  emit('decide', changed ? { kind, generation, rights: approved.value } : { kind, generation })
}
const confirm = defineModel<string | undefined>('confirm')
const emit = defineEmits<{ decide: [command: InboxAccessDecision] }>()
const messages = useInboxProfileMessages()
const text = computed(() => messages.value.inboxAccess)
function scope(value: InboxGrant['requested']) {
  return [value.provider, value.role, ...value.rights.map((right) => text.value.rights[right]), ...value.targets].join(
    ' · '
  )
}
</script>
<template>
  <article>
    <header class="control-row">
      <strong>{{ grant.requested.name }} · {{ grant.requested.actor }}</strong>
      <span :class="{ attention: grant.state === 'pending' }">{{ text.states[grant.state] }}</span>
    </header>
    <p>{{ grant.client }}</p>
    <p v-if="grant.state === 'pending' && grant.previous">{{ text.previous }} · {{ scope(grant.previous) }}</p>
    <p><template v-if="grant.state === 'pending'">{{ text.requested }} · </template>{{ scope(grant.requested) }}</p>
    <p v-if="grant.requested.until">
      {{ text.until }} · {{ new Date(grant.requested.until).toLocaleString(currentLocale()) }}
    </p>
    <fieldset v-if="grant.state === 'pending'">
      <legend>{{ messages.inboxProfile.capability }}</legend>
      <label v-for="right in grant.requested.rights" :key="right">
        <input type="checkbox" v-model="approved" :value="right" :disabled="busy" />{{ text.rights[right] }}
      </label>
    </fieldset>
    <div v-if="grant.state === 'pending'" class="choices control-row">
      <button
        class="button quiet"
        data-decision="reject"
        type="button"
        :disabled="busy"
        @click="emit('decide', { kind: 'reject', generation: grant.generation })"
      >
        {{ text.reject }}
      </button>
      <button class="button" data-decision="once" type="button" :disabled="busy" @click="allow('once')">
        {{ text.once }}
      </button>
      <button
        v-if="grant.canPersist"
        class="button primary"
        data-decision="always"
        type="button"
        :disabled="busy"
        @click="allow('always')"
      >
        {{ text.always }}
      </button>
    </div>
    <div v-if="grant.state === 'approved'" class="choices control-row">
      <template v-if="confirm === grant.generation">
        <button class="button" type="button" :disabled="busy" @click="confirm = undefined">{{ text.cancel }}</button>
        <button
          class="button danger"
          type="button"
          :disabled="busy"
          @click="emit('decide', { kind: 'revoke', generation: grant.generation })"
        >
          {{ text.confirm }}
        </button>
      </template>
      <button v-else class="button" type="button" :disabled="busy" @click="confirm = grant.generation">
        {{ text.revoke }}
      </button>
    </div>
  </article>
</template>
<style scoped>
header {
  justify-content: space-between;
}
article {
  border-top: 1px solid var(--line);
  padding: 14px 0;
}
p,
header span {
  font-size: var(--text-m);
  color: var(--muted);
}
.attention {
  color: var(--amber);
}
.choices {
  justify-content: flex-end;
}
fieldset {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  border: 0;
  padding: 4px 0 12px;
  min-width: 0;
}
fieldset label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-m);
}
legend {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>

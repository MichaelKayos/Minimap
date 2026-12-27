<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { RoleDifference, RoleBaseline } from '../../../../shared/agent-inbox/role-review'
import { storeToRefs } from 'pinia'
import { useInboxRoles } from '../../stores/inbox-roles'
import { providerLimits, providerName } from '../../agent-inbox/profiles'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'

const messages = useInboxProfileMessages()
const text = computed(() => messages.value.inboxProfile)
const roles = useInboxRoles()
const { pending, busy, failed } = storeToRefs(roles)
const selected = ref<string[]>([])
async function load(item?: RoleDifference) {
  if (item && !selected.value.includes(item.token)) return
  await roles.load(item)
  selected.value = []
}
function fields({ profile, template }: RoleBaseline) {
  const t = text.value
  return [
    [t.provider, profile.provider === 'mailbox' ? t.mailbox : providerName(profile.provider, messages.value)],
    [t.activation, messages.value.inbox.involvement[profile.activation]],
    [t.capability, [t.capabilities[profile.capabilityProfile], ...providerLimits(profile, messages.value)].join(' · ')],
    [t.targets, profile.allowedTargets.join(', ') || t.noTemplate],
    [t.model, profile.model + ' · ' + profile.effort],
    [t.template, profile.template || t.noTemplate],
    [t.prompt, [profile.body, template].filter(Boolean).join('\n')]
  ]
}
function columns(item: RoleDifference) {
  const previous = item.before ? [{ heading: text.value.before, fields: fields(item.before) }] : []
  return [...previous, { heading: text.value.after, fields: fields(item.after) }]
}
onMounted(() => load())
</script>
<template>
  <section :aria-busy="busy">
    <h2 class="with-action" data-setting="roles">
      {{ text.roles }}
      <button class="button" type="button" :disabled="busy" @click="load()">{{ messages.inboxAccess.reload }}</button>
    </h2>
    <p v-if="failed" role="alert">{{ text.reviewFailed }}</p>
    <p v-else-if="!busy && !pending.length">{{ text.reviewed }}</p>
    <details v-for="item in pending" :key="item.token" :data-role-id="item.after.profile.id">
      <summary>{{ item.after.profile.name }} · {{ item.after.profile.id }}</summary>
      <article v-for="column in columns(item)" :key="column.heading">
        <strong>{{ column.heading }}</strong>
        <dl>
          <template v-for="[label, value] in column.fields" :key="label">
            <dt>{{ label }}</dt>
            <dd>{{ value }}</dd>
          </template>
        </dl>
      </article>
      <label
        ><input type="checkbox" v-model="selected" :value="item.token" :disabled="busy" />{{ text.includeOpen }}</label
      >
      <button
        class="button primary"
        type="button"
        data-accept-role
        :disabled="busy || !selected.includes(item.token)"
        @click="load(item)"
      >
        {{ text.approveRole }}
      </button>
    </details>
  </section>
</template>
<style scoped>
label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 12px 0;
}
details {
  border-top: 1px solid var(--line);
  padding: 10px 0;
}
summary {
  cursor: pointer;
}
article {
  margin-top: 14px;
}
dl {
  display: grid;
  grid-template-columns: minmax(85px, 30%) 1fr;
  gap: 6px;
  margin: 10px 0;
}
dd {
  white-space: pre-wrap;
  margin: 0;
  max-height: 12rem;
  overflow: auto;
}
dt,
p {
  color: var(--muted);
}
</style>

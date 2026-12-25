<script setup lang="ts">
/**
 * Inbox › Kommunikation auf der Seite Einstellungen (app-rahmen/87, Plan Entscheidung 6): direkte Nachrichten,
 * Matrix der Rollen, zu prüfende Rollen und die Zugriffe. Die Zugriffe stehen nur hier, nicht mehr unter Verbindungen.
 */
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { inboxTrust, type InboxAccessDecision } from '../../../../shared/agent-inbox/access'
import InboxRoleReview from './InboxRoleReview.vue'
import InboxTeamDialog from './InboxTeamDialog.vue'
import InboxGrantRow from './InboxGrantRow.vue'
import SettingsRow from '../settings/SettingsRow.vue'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'
import { useInboxAccess } from '../../stores/inbox-access'
const messages = useInboxProfileMessages()
const text = computed(() => messages.value.inboxAccess)
const access = useInboxAccess()
const { snapshot, busy, failed } = storeToRefs(access)
const matrix = ref(false)
const confirm = ref<string>()
async function load(command?: InboxAccessDecision) {
  confirm.value = undefined
  await access.load(command)
}
function changeTrust(event: Event) {
  const field = event.target
  if (!(field instanceof HTMLSelectElement)) return
  const trust = inboxTrust.find((key) => key === field.value)
  if (trust) void load({ kind: 'trust', trust })
}

onMounted(() => load())
</script>

<template>
  <section class="inbox-access" :aria-busy="busy">
    <SettingsRow v-if="snapshot" :label="text.trust" setting="trust">
      <select name="trust" :value="snapshot.trust" :disabled="busy" @change="changeTrust">
        <option v-for="key in inboxTrust" :value="key" :key="key">{{ text.options[key] }}</option>
      </select>
    </SettingsRow>
    <p class="matrix">
      <button class="button" type="button" @click="matrix = true">{{ messages.inboxProfile.matrix }}</button>
    </p>
    <InboxTeamDialog v-if="matrix" mode="matrix" @close="matrix = false" />
    <InboxRoleReview />
    <h2 class="with-action" data-setting="grants">
      {{ text.heading }}
      <button class="button" type="button" :disabled="busy" @click="load()">{{ text.reload }}</button>
    </h2>
    <p v-if="failed" class="state error" role="alert">{{ text.failed }}</p>
    <p v-else-if="snapshot && !snapshot.grants.length" class="state">{{ text.empty }}</p>
    <InboxGrantRow
      v-for="grant in snapshot?.grants"
      :key="grant.generation"
      :grant="grant"
      :busy="busy"
      v-model:confirm="confirm"
      @decide="load"
    />
  </section>
</template>

<style scoped>
.inbox-access {
  overflow-wrap: anywhere;
}
.matrix {
  margin: 12px 0 0;
}
p {
  font-size: var(--text-m);
  color: var(--muted);
}
</style>

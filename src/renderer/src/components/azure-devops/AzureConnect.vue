<script setup lang="ts">
/**
 * Verbinden (azure-devops/02): Organisation und Projekt, vorbelegt aus `origin`; die laufende Prüfung; oder die
 * Verbindung aus dem Repository, die auf diesem Rechner noch niemand bestätigt hat. Verbunden wird erst nach der Rückfrage.
 */
import { computed, ref, watch } from 'vue'
import {
  BACKLOG_PATH,
  CONNECTION_PATH,
  isOrganization,
  isProject,
  organizationUrl,
  type AzureConnection
} from '../../../../shared/azure-devops/connection'
import { useAzureMessages } from '../../composables/use-azure-messages'
import { useAzureDevOpsStore } from '../../stores/azure-devops'
import LoadingNotice from '../ui/LoadingNotice.vue'
import AzureField from './AzureField.vue'
import AzureGiven from './AzureGiven.vue'
import AzureQuestion from './AzureQuestion.vue'
import AzureReason from './AzureReason.vue'

const t = useAzureMessages()
const store = useAzureDevOpsStore()
const organization = ref('')
const project = ref('')
const suggestion = computed(() => (store.state?.kind === 'none' ? store.state.suggestion : undefined))
const given = computed(() => (store.state?.kind === 'unconfirmed' ? store.state : undefined))
// Nur in leere Felder: Was der Nutzer schrieb, bleibt.
watch(
  suggestion,
  (next) => {
    if (!next || organization.value || project.value) return
    organization.value = next.organization
    project.value = next.project
  },
  { immediate: true }
)

const typed = computed<AzureConnection>(() => ({
  organization: organization.value.trim(),
  project: project.value.trim()
}))
const invalidOrganization = computed(() => !!typed.value.organization && !isOrganization(typed.value.organization))
const invalidProject = computed(() => !!typed.value.project && !isProject(typed.value.project))
const ready = computed(() => isOrganization(typed.value.organization) && isProject(typed.value.project))

/** Was die Rückfrage nennt, steht fest, solange sie offen ist: Bestätigt wird genau das Gezeigte. */
const asked = ref<AzureConnection>()
function ask(target: AzureConnection): void {
  asked.value = { ...target }
}
function confirm(): void {
  const target = asked.value
  asked.value = undefined
  if (target) void store.connect(target)
}
</script>

<template>
  <AzureGiven v-if="store.state?.kind === 'checking'" :connection="store.state.connection">
    <LoadingNotice :label="t.azureDevOps.checking" />
    <button type="button" class="button" @click="store.cancel()">{{ t.azureDevOps.cancel }}</button>
  </AzureGiven>
  <AzureGiven v-else-if="given" :connection="given.connection" :before="given.before" unconfirmed>
    <AzureReason v-if="store.reason" :reason="store.reason" />
    <button type="button" class="button primary" @click="ask(given.connection)">{{ t.azureDevOps.review }}</button>
  </AzureGiven>
  <form v-else class="form-dialog" @submit.prevent="ready && ask(typed)">
    <AzureField
      v-model="organization"
      :label="t.azureDevOps.organization"
      :suggested="suggestion?.organization"
      :error="invalidOrganization ? t.azureDevOps.invalidName : undefined"
    />
    <AzureField
      v-model="project"
      :label="t.azureDevOps.project"
      :suggested="suggestion?.project"
      :error="invalidProject ? t.azureDevOps.invalidProject : undefined"
    />
    <AzureReason v-if="store.reason" :reason="store.reason" />
    <button type="submit" class="button primary" :disabled="!ready">
      {{ store.reason ? t.azureDevOps.retry : t.azureDevOps.connect }}
    </button>
  </form>
  <AzureQuestion
    v-if="asked"
    :title="t.azureDevOps.confirmTitle"
    :action="t.azureDevOps.connect"
    @close="asked = undefined"
    @confirm="confirm"
  >
    <dl class="facts">
      <dt>{{ t.azureDevOps.organization }}</dt>
      <dd>{{ asked.organization }}</dd>
      <dt>{{ t.azureDevOps.project }}</dt>
      <dd>{{ asked.project }}</dd>
      <dt>{{ t.azureDevOps.address }}</dt>
      <dd class="mono">{{ organizationUrl(asked.organization) }}</dd>
      <dt>{{ t.azureDevOps.inRepository }}</dt>
      <dd class="mono">
        <ul>
          <li>{{ CONNECTION_PATH }}</li>
          <li>{{ `${BACKLOG_PATH}*.md` }}</li>
        </ul>
      </dd>
      <dt>{{ t.azureDevOps.visibleTo }}</dt>
      <dd>{{ t.azureDevOps.everyone }}</dd>
    </dl>
  </AzureQuestion>
</template>

<style scoped>
form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 420px;
}
form > .button {
  align-self: flex-start;
}
</style>

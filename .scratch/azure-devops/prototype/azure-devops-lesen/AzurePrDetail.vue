<script setup lang="ts">
/** Ein Azure-PR im Detail, nur lesend: Kopf, Beschreibung, Checks, Änderungen. */
import { computed, onMounted, ref } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import { api } from '@src/renderer/src/app/api'
import type { PullRequest } from '@src/shared/pull-requests'
import { usePrMessages } from '@src/renderer/src/composables/use-pr-messages'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import PrChanges from '@src/renderer/src/components/pull-requests/PrChanges.vue'
import { requestClient } from '@src/renderer/src/pull-requests/client'
import { azure, candidates, checks, connection } from './daten'
import { useTexte } from './texte'
import AzureChecks from './AzureChecks.vue'

const props = defineProps<{ pr: PullRequest }>()
const emit = defineEmits<{ open: [id: string] }>()
const t = useTexte()
const messages = usePrMessages()
const m = computed(() => messages.value.pullRequests)
const { state } = useClickdummy()
const store = usePullRequestsStore()
const az = computed(() => azure.get(props.pr.id))
const title = computed(() => (az.value ? `!${az.value.number} ` : '') + props.pr.title)
const tabs = ['overview', 'changes'] as const
const tab = ref<(typeof tabs)[number]>(state.value === 'pr-ohne-diff' ? 'changes' : 'overview')
const matching = computed(() =>
  state.value === 'pr-mehrdeutig' ? store.items.filter((pr) => candidates.includes(pr.id)) : []
)
const byState: Record<string, keyof typeof checks> = {
  'pr-bestanden': 'passed',
  'pr-veraltet': 'stale',
  'pr-unbekannt': 'unknown'
}
const result = computed(() => checks[byState[state.value] ?? 'red'])
const url = computed(() => {
  const { organization, project } = connection
  return `https://dev.azure.com/${organization}/${project}/_git/${az.value?.repository}/pullrequest/${az.value?.number}`
})
const missing = computed(() => state.value === 'pr-ohne-diff' || az.value?.repository === 'rechnungsdienst')
onMounted(async () => {
  const reply = await requestClient(api).inspect({ id: props.pr.id })
  if ('value' in reply) store.inspection = reply.value
})
</script>

<template>
  <h1 tabindex="-1">{{ title }}</h1>
  <div class="pr-row meta">
    <span v-if="az">{{ t[az.status] }}</span>
    <span v-else class="pr-warning">{{ state === 'pr-ungeladen' ? t.unknownStand : t.ambiguous }}</span>
    <code>{{ pr.branch }} → {{ pr.base }}</code>
    <template v-if="az">
      <span>Azure DevOps · {{ az.repository }}</span>
      <span>{{ t.author }} {{ az.author }}</span>
      <a :href="url" target="_blank" rel="noreferrer">{{ t.openInAzure }}</a>
    </template>
  </div>
  <nav class="pr-row" :aria-label="m.title">
    <button
      v-for="name in tabs"
      :key="name"
      class="button quiet"
      :aria-current="tab === name ? 'page' : undefined"
      @click="tab = name"
    >
      {{ m.tabs[name] }}
    </button>
  </nav>
  <template v-if="tab === 'overview'">
    <section v-if="matching.length">
      <h2>{{ matching.length }} {{ t.ambiguousCount }}</h2>
      <button v-for="entry in matching" :key="entry.id" class="pr-entry" @click="emit('open', entry.id)">
        !{{ azure.get(entry.id)?.number }} {{ entry.title }}
      </button>
    </section>
    <section v-if="pr.description">
      <h2>{{ m.description }}</h2>
      <p>{{ pr.description }}</p>
    </section>
    <AzureChecks v-if="az" :checks="result" />
  </template>
  <p v-else-if="missing" role="status">{{ t.diffMissing }}</p>
  <PrChanges v-else />
</template>

<style scoped>
.meta {
  margin: 12px 0;
  font-size: var(--text-s);
}
nav {
  margin: 16px 0;
  gap: 3px;
  border-bottom: 1px solid var(--line);
}
nav button[aria-current] {
  color: var(--accent);
  border-bottom: 2px solid var(--accent);
  border-radius: 0;
}
a {
  color: var(--accent);
}
</style>

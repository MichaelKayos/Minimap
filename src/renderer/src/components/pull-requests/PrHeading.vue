<script setup lang="ts">
import { computed } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
import { currentLocale } from '../../composables/use-i18n'
import { usePullRequestsStore } from '../../stores/pull-requests'
defineProps<{ listing: boolean }>()
const emit = defineEmits<{ refresh: [] }>()
const store = usePullRequestsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const busy = computed(() => store.saving || store.loading)
</script>
<template>
  <header class="pr-row">
    <h1 v-if="listing" tabindex="-1">{{ m.title }}</h1>
    <button v-else class="button quiet" @click="store.showList()">{{ m.back }}</button>
    <span v-if="store.snapshot?.syncedAt" class="pr-muted"
      >{{ m.synced }} · {{ new Date(store.snapshot.syncedAt).toLocaleString(currentLocale()) }}</span
    >
    <button class="button" :disabled="busy" @click="emit('refresh')">{{ m.refresh }}</button>
    <button class="button" :disabled="busy || !store.snapshot" @click="store.change({ kind: 'sync' })">
      {{ m.sync }}
    </button>
    <button v-if="listing" class="button primary" :disabled="busy" @click="store.creating = true">
      {{ m.newPr }}
    </button>
  </header>
  <p v-if="busy" role="status">{{ store.loading ? m.loading : m.saving }}</p>
  <p v-if="store.problem" class="pr-warning" role="alert">{{ m.errors[store.problem] }}</p>
  <p v-if="store.snapshot?.invalid" class="pr-warning">{{ m.invalid }} · {{ store.snapshot.invalid }}</p>
</template>

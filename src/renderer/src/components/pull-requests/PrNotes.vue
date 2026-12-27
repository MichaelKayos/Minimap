<script setup lang="ts">
import PrReplies from './PrReplies.vue'
import PrHistory from './PrHistory.vue'
import type { PullRequest } from '../../../../shared/pull-requests'
import { usePrMessages } from '../../composables/use-pr-messages'
import { currentLocale } from '../../composables/use-i18n'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { computed } from 'vue'
import { active } from '../../pull-requests/list'
const props = defineProps<{ pr: PullRequest; head: string }>()
const store = usePullRequestsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const notes = computed(() => props.pr.notes)
const busy = computed(() => store.saving || store.loading)
const selected = defineModel<number[]>({ required: true })
</script>
<template>
  <PrHistory v-if="store.tab === 'history'" :pr="pr" />
  <p v-if="!notes.length">{{ m.noNotes }}</p>
  <div class="pr-panel" v-for="(note, i) in notes" :key="i">
    <div class="pr-row">
      <small
        >{{ new Date(note.createdAt).toLocaleString(currentLocale()) }} ·
        {{ note.resolved ? m.resolved : m.open }}</small
      >
      <span v-if="note.head !== head || (note.base && note.base !== store.inspection?.base)" class="pr-warning">{{
        m.stale
      }}</span>
      <code>{{ note.head }}</code>
    </div>
    <p class="body">{{ note.text }}</p>
    <PrReplies :pr="pr" :index="i" />
    <div v-if="active(pr) && store.tab !== 'history'" class="pr-row">
      <button
        class="button"
        v-if="!note.resolved"
        :disabled="busy"
        @click="store.change({ kind: 'resolve', id: pr.id, index: i })"
      >
        {{ m.resolve }}
      </button>
      <label><input v-model="selected" type="checkbox" :value="i" /> {{ m.handoff }}</label>
    </div>
  </div>
</template>
<style scoped>
.body {
  white-space: pre-wrap;
}
</style>

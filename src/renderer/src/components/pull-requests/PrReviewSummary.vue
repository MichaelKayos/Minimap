<script setup lang="ts">
import { computed } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
import { checksResult } from '../../pull-requests/list'
import { currentLocale } from '../../composables/use-i18n'
import type { PullRequest, PrInspection } from '../../../../shared/pull-requests'
const props = defineProps<{ pr: PullRequest; inspection: PrInspection }>()
const messages = usePrMessages()
const m = computed(() => messages.value.pullRequests)
const current = computed(() =>
  props.pr.notes.filter((note) => note.head === props.inspection.head && note.base === props.inspection.base)
)
const checks = computed(() => checksResult(props.inspection))
const accepted = computed(() => current.value.filter((note) => note.verdict === 'accept').length)
const later = computed(() => current.value.filter((note) => note.verdict === 'followUp'))
const pending = computed(() => props.pr.notes.filter((note) => !note.resolved).length)
const approved = computed(() => props.pr.approval === props.inspection.head + ':' + props.inspection.base)
const stale = computed(() => props.pr.notes.some((note) => note.head !== props.inspection.head))
const date = computed(() => (props.pr.approvedAt ? new Date(props.pr.approvedAt).toLocaleString(currentLocale()) : ''))
</script>
<template>
  <section class="pr-panel">
    <h3>{{ m.result }}</h3>
    <p>{{ m.accept }} · {{ accepted }} · {{ m.unresolved }} · {{ pending }} · {{ m.followUp }} · {{ later.length }}</p>
    <p v-for="note in later" :key="note.createdAt">{{ note.text }}</p>
    <p v-if="pr.platform && checks">{{ m[checks] }}</p>
    <p v-if="pr.platform?.labels.includes('done')">{{ m.completed }}</p>
    <p v-if="stale" class="pr-warning">{{ m.recheck }}</p>
    <p v-if="approved" role="status">{{ m.approved }} · {{ date }} · <code>{{ inspection.head }}</code></p>
  </section>
</template>

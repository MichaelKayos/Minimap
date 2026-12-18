<script setup lang="ts">
import RecheckEvidence from './RecheckEvidence.vue'
import { computed } from 'vue'
import type { Recheck } from '../../composables/use-recheck'
import { useMessages } from '../../composables/use-i18n'
import { useReviewChatStore } from '../../stores/review-chat'
const t = useMessages()
const words = computed(() => t.value.workflow.review.recheck)
const chat = useReviewChatStore()
const props = defineProps<{
  state: Recheck
  head: string | null
  previous: NonNullable<Recheck['latest']>
  retained: string[]
}>()
defineEmits<{ file: [path: string] }>()
const revisions = computed(() => [props.previous.code?.head, props.head].map((hash) => hash?.slice(0, 8)).join(' → '))
</script>
<template>
  <div v-if="state.answers.length" class="answers">
    <h3>{{ words.answers }}</h3>
    <button
      v-for="answer in state.answers"
      :key="answer.id"
      type="button"
      class="button quiet"
      @click="chat.open(previous.ticket.path, answer.id)"
    >
      {{ answer.from }} · {{ answer.body }}
    </button>
  </div>
  <p v-if="!state.files" class="missing">{{ words.missing }}</p>
  <details v-else>
    <summary>{{ words.files(state.files.length) }} · {{ revisions }}</summary>
    <button v-for="path in state.files" :key="path" type="button" class="button quiet" @click="$emit('file', path)">
      {{ path }}
    </button>
  </details>
  <RecheckEvidence :previous="previous" />
  <details v-if="state.done.length">
    <summary>{{ words.done }} · {{ state.done.length }}</summary>
    <p v-for="row in state.done" :key="row.note.id">{{ row.original.text }} · {{ row.detail }}</p>
  </details>
  <details v-if="retained.length">
    <summary>{{ words.retained }} · {{ retained.length }}</summary>
    <p v-for="(label, index) in retained" :key="index">{{ label }}</p>
  </details>
</template>
<style scoped src="./recheck.css"></style>
